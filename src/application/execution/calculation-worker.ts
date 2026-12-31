import { Buffer } from "node:buffer";
import { serializeMcpResult } from "../../adapters/serialization/index.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import type { JsonObject } from "../../core/types/json.js";
import { createDefaultFormulaExecutorRegistry } from "./default-executors.js";
import { CALCULATION_LIMITS } from "./execution-limits.js";

interface WorkerRequest {
  readonly formulaId: string;
  readonly operationId: string;
  readonly inputs: JsonObject;
}

interface WorkerSuccess {
  readonly ok: true;
  readonly result: unknown;
}

interface WorkerFailure {
  readonly ok: false;
  readonly code: string;
}

type WorkerResponse = WorkerSuccess | WorkerFailure;

const registry = createDefaultFormulaExecutorRegistry();
let requestHandled = false;

/**
 * Child-process entrypoint. It accepts one strict JSON request and resolves
 * only an exact formula/operation pair in the generated static registry.
 * No caller-supplied module, export, member name, or executable code is accepted.
 */
process.on("message", (message: unknown) => {
  if (requestHandled) return;
  requestHandled = true;
  void executeRequest(message)
    .then(sendResponse)
    .catch(() => sendResponse({ ok: false, code: "INTERNAL_ERROR" }));
});

async function executeRequest(message: unknown): Promise<WorkerResponse> {
  const request = parseWorkerRequest(message);
  if (request === undefined) return { ok: false, code: "INVALID_ARGUMENT" };

  const executor = registry.get(request.formulaId, request.operationId);
  if (executor === undefined) return { ok: false, code: "FORMULA_NOT_EXECUTABLE" };

  try {
    const rawResult = await executor.execute(request.inputs);
    const result = serializeMcpResult(rawResult);
    const outputBytes = Buffer.byteLength(JSON.stringify(result), "utf8");
    if (outputBytes > CALCULATION_LIMITS.maximumOutputBytes) {
      return { ok: false, code: "RESOURCE_LIMIT_EXCEEDED" };
    }
    return { ok: true, result };
  } catch (error) {
    if (error instanceof QuantiFiMcpError) {
      const safeCodes = new Set([
        "INVALID_ARGUMENT",
        "RESOURCE_LIMIT_EXCEEDED",
        "DEPENDENCY_ERROR",
        "INTERNAL_ERROR",
      ]);
      return {
        ok: false,
        code: safeCodes.has(error.code) ? error.code : "DEPENDENCY_ERROR",
      };
    }
    return { ok: false, code: "DEPENDENCY_ERROR" };
  }
}

function parseWorkerRequest(value: unknown): WorkerRequest | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);

  if (
    keys.length !== 3 ||
    !keys.includes("formulaId") ||
    !keys.includes("operationId") ||
    !keys.includes("inputs") ||
    typeof record.formulaId !== "string" ||
    record.formulaId.trim() !== record.formulaId ||
    record.formulaId.length === 0 ||
    record.formulaId.length > 128 ||
    typeof record.operationId !== "string" ||
    record.operationId.trim() !== record.operationId ||
    record.operationId.length === 0 ||
    record.operationId.length > 256 ||
    typeof record.inputs !== "object" ||
    record.inputs === null ||
    Array.isArray(record.inputs)
  ) {
    return undefined;
  }

  return {
    formulaId: record.formulaId,
    operationId: record.operationId,
    inputs: record.inputs as JsonObject,
  };
}

function sendResponse(response: WorkerResponse): void {
  if (typeof process.send !== "function") {
    process.exitCode = 1;
    return;
  }
  process.send(response, () => {
    if (process.connected) process.disconnect?.();
  });
}
