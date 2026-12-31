import { Buffer } from "node:buffer";
import { fork, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { serializeMcpResult } from "../../adapters/serialization/index.js";
import type { QuantiFiMcpErrorCode } from "../../core/errors/error-codes.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import type { JsonObject, JsonValue } from "../../core/types/json.js";
import { CALCULATION_LIMITS } from "./execution-limits.js";

/** Port used by the calculation service to invoke a trusted formula handler. */
export interface CalculationRunner {
  /**
   * Execute an exact registered formula using normalized JSON input.
   * @param formulaId Exact stable identifier in the trusted executor registry.
   * @param inputs Bounded JSON object already normalized by the parent calculation service.
   * @param operationId Exact operation ID within the formula; defaults to formulaId for legacy callers.
   * @returns The JSON-safe result produced by the isolated worker.
   * @throws QuantiFiMcpError When execution fails, times out, or exceeds a resource limit.
   */
  execute(formulaId: string, inputs: JsonObject, operationId?: string): Promise<JsonValue>;
}

/** Trusted implementation options for tests and server composition. */
export interface CalculationProcessRunnerOptions {
  /** Absolute path to a trusted worker entrypoint; defaults to the built-in worker. */
  readonly workerPath?: string;
  /** Wall-clock timeout, bounded to prevent disabling the execution deadline. */
  readonly timeoutMs?: number;
  /** V8 old-space limit, bounded to a conservative range. */
  readonly maximumOldSpaceMegabytes?: number;
  /** Maximum serialized result size returned over IPC. */
  readonly maximumOutputBytes?: number;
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

const safeWorkerErrorCodes = new Set<string>([
  "INVALID_ARGUMENT",
  "FORMULA_NOT_EXECUTABLE",
  "RESOURCE_LIMIT_EXCEEDED",
  "DEPENDENCY_ERROR",
  "INTERNAL_ERROR",
]);

const safeWorkerErrorMessages: Readonly<Record<string, string>> = Object.freeze({
  INVALID_ARGUMENT: "The formula inputs do not match the registered execution contract.",
  FORMULA_NOT_EXECUTABLE: "The formula is not available in the isolated executor.",
  RESOURCE_LIMIT_EXCEEDED: "The isolated calculation exceeded a resource limit.",
  DEPENDENCY_ERROR: "The isolated QuantiFi calculation could not be completed.",
  INTERNAL_ERROR: "The isolated calculation could not be completed.",
});

/**
 * Runs each calculation in a fresh Node child process with a bounded V8 heap,
 * a strict JSON IPC envelope, suppressed worker output, and a hard deadline.
 * @param options Trusted process-runner options; never populate these from a client request.
 * @returns A calculation runner that terminates each child before completing.
 */
export function createCalculationProcessRunner(
  options: CalculationProcessRunnerOptions = {},
): CalculationRunner {
  const workerPath = options.workerPath
    ?? fileURLToPath(new URL("./calculation-worker.js", import.meta.url));
  const timeoutMs = options.timeoutMs ?? CALCULATION_LIMITS.maximumElapsedMilliseconds;
  const maximumOldSpaceMegabytes = options.maximumOldSpaceMegabytes
    ?? CALCULATION_LIMITS.maximumOldSpaceMegabytes;
  const maximumOutputBytes = options.maximumOutputBytes ?? CALCULATION_LIMITS.maximumOutputBytes;

  assertIntegerRange(timeoutMs, 100, 10_000, "Calculation timeout");
  assertIntegerRange(maximumOldSpaceMegabytes, 32, 128, "Worker old-space limit");
  assertIntegerRange(maximumOutputBytes, 1_024, 524_288, "Calculation output limit");

  return Object.freeze({
    execute: async (formulaId: string, inputs: JsonObject, operationId?: string): Promise<JsonValue> => (
      runWorker(workerPath, { formulaId, operationId: operationId ?? formulaId, inputs }, {
        timeoutMs,
        maximumOldSpaceMegabytes,
        maximumOutputBytes,
      })
    ),
  });
}

interface RunWorkerOptions {
  readonly timeoutMs: number;
  readonly maximumOldSpaceMegabytes: number;
  readonly maximumOutputBytes: number;
}

function runWorker(
  workerPath: string,
  request: { readonly formulaId: string; readonly operationId: string; readonly inputs: JsonObject },
  options: RunWorkerOptions,
): Promise<JsonValue> {
  return new Promise<JsonValue>((resolve, reject) => {
    let child: ChildProcess;
    try {
      child = fork(workerPath, [], {
        cwd: process.cwd(),
        env: createWorkerEnvironment(),
        execArgv: ["--max-old-space-size=" + options.maximumOldSpaceMegabytes],
        serialization: "json",
        stdio: ["ignore", "ignore", "ignore", "ipc"],
        windowsHide: true,
      });
    } catch {
      reject(dependencyError());
      return;
    }

    let response: WorkerResponse | undefined;
    let failure: QuantiFiMcpError | undefined;
    let settled = false;

    const finish = (error?: QuantiFiMcpError, result?: JsonValue): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.off("message", onMessage);
      child.off("error", onError);
      child.off("close", onClose);
      if (error !== undefined) reject(error);
      else if (result !== undefined) resolve(result);
      else reject(dependencyError());
    };

    const terminate = (error: QuantiFiMcpError): void => {
      if (settled || failure !== undefined) return;
      failure = error;
      child.kill("SIGKILL");
    };

    const onMessage = (message: unknown): void => {
      if (response !== undefined) {
        terminate(dependencyError());
        return;
      }
      const parsed = parseWorkerResponse(message);
      if (parsed === undefined) {
        terminate(dependencyError());
        return;
      }
      response = parsed;
    };

    const onError = (): void => {
      terminate(dependencyError());
    };

    // "close" also follows spawn failures; relying on "exit" alone can leave a
    // rejected-to-spawn child promise pending until the hard deadline.
    const onClose = (code: number | null): void => {
      if (failure !== undefined) {
        finish(failure);
        return;
      }
      if (code !== 0 || response === undefined) {
        finish(dependencyError());
        return;
      }
      if (!response.ok) {
        finish(workerError(response.code));
        return;
      }

      try {
        const result = serializeMcpResult(response.result);
        const outputBytes = Buffer.byteLength(JSON.stringify(result), "utf8");
        if (outputBytes > options.maximumOutputBytes) {
          finish(resourceLimitError("The calculation result exceeded the IPC output limit."));
          return;
        }
        finish(undefined, result);
      } catch (error) {
        finish(error instanceof QuantiFiMcpError ? error : dependencyError());
      }
    };

    const timer = setTimeout(() => {
      terminate(resourceLimitError("The calculation exceeded its hard execution deadline."));
    }, options.timeoutMs);

    child.once("message", onMessage);
    child.once("error", onError);
    child.once("close", onClose);

    try {
      child.send(request, (error) => {
        if (error !== null) terminate(dependencyError());
      });
    } catch {
      terminate(dependencyError());
    }
  });
}

function parseWorkerResponse(value: unknown): WorkerResponse | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);

  if (
    record.ok === true &&
    keys.length === 2 &&
    keys.includes("ok") &&
    keys.includes("result")
  ) {
    return { ok: true, result: record.result };
  }

  if (
    record.ok === false &&
    keys.length === 2 &&
    keys.includes("ok") &&
    keys.includes("code") &&
    typeof record.code === "string" &&
    safeWorkerErrorCodes.has(record.code)
  ) {
    return { ok: false, code: record.code };
  }

  return undefined;
}

function workerError(code: string): QuantiFiMcpError {
  const safeCode = safeWorkerErrorCodes.has(code) ? code : "DEPENDENCY_ERROR";
  const message = safeWorkerErrorMessages[safeCode]
    ?? "The isolated QuantiFi calculation could not be completed.";
  return new QuantiFiMcpError({
    code: safeCode as QuantiFiMcpErrorCode,
    message,
  });
}

function createWorkerEnvironment(): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  const allowedKeys = [
    "PATH",
    "Path",
    "SYSTEMROOT",
    "SystemRoot",
    "WINDIR",
    "TEMP",
    "TMP",
  ];

  for (const key of allowedKeys) {
    const value = process.env[key];
    if (value !== undefined) environment[key] = value;
  }
  return environment;
}

function assertIntegerRange(
  value: number,
  minimum: number,
  maximum: number,
  label: string,
): void {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new QuantiFiMcpError({
      code: "INVALID_ARGUMENT",
      message: label + " is outside the supported range.",
    });
  }
}

function dependencyError(): QuantiFiMcpError {
  return new QuantiFiMcpError({
    code: "DEPENDENCY_ERROR",
    message: "The isolated QuantiFi calculation could not be completed.",
  });
}

function resourceLimitError(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "RESOURCE_LIMIT_EXCEEDED", message });
}
