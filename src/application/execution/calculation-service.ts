import { Buffer } from "node:buffer";
import type { CatalogFormulaDescriptor, FormulaCatalogPort } from "../catalog/catalog-port.js";
import type { JsonObject, JsonValue } from "../../core/types/json.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import { serializeMcpResult } from "../../adapters/serialization/index.js";
import type { FormulaExecutorRegistry, RegisteredFormulaExecutor } from "../../registry/executor-registry.js";
import {
  createCalculationProcessRunner,
  type CalculationRunner,
} from "./calculation-runner.js";
import {
  sharedCalculationExecutionGate,
  type CalculationExecutionGate,
} from "./execution-gate.js";
import { CALCULATION_LIMITS } from "./execution-limits.js";

export { CALCULATION_LIMITS } from "./execution-limits.js";

/** Untrusted formula invocation accepted from the MCP boundary. */
export interface CalculateFormulaInput {
  /** Exact stable formula ID to execute. */
  readonly formulaId: string;
  /** Untrusted formula-specific values; each registered formula validates its own input shape. */
  readonly inputs: unknown;
}

/** Normalized calculation response returned to MCP clients. */
export interface CalculationResult {
  /** Exact stable formula ID to execute. */
  readonly formulaId: string;
  /** Canonical formula name copied from the upstream catalogue. */
  readonly formulaName: string;
  /** Independent validation state reported by the upstream catalogue. */
  readonly validationStatus: CatalogFormulaDescriptor["validationStatus"];
  /** Disclosure returned when upstream validation is pending. */
  readonly validationNotice?: string;
  /** JSON-safe result returned by the upstream QuantiFi operation. */
  readonly result: JsonValue;
}

/** Application use case for explicitly registered QuantiFi calculations. */
export interface CalculationService {
  /** Validates and executes one formula from the explicit static executor registry. */
  calculate(input: CalculateFormulaInput): Promise<CalculationResult>;
}

/**
 * Creates the statically registered calculation use case.
 *
 * Inputs are normalized and size-checked in the parent process. The trusted
 * runner executes a static formula ID in a child process and returns bounded
 * JSON. A process-wide gate prevents stateless HTTP requests from multiplying
 * the concurrency budget by creating separate MCP server instances.
 *
 * @param catalog Compatible QuantiFi formula catalogue.
 * @param registry Trusted static executor registry used for preflight checks.
 * @param runner Isolated calculation runner; injectable for deterministic tests.
 * @param executionGate Shared process-wide execution admission gate.
 * @returns Frozen calculation service.
 */
export function createCalculationService(
  catalog: FormulaCatalogPort,
  registry: FormulaExecutorRegistry,
  runner: CalculationRunner = createCalculationProcessRunner(),
  executionGate: CalculationExecutionGate = sharedCalculationExecutionGate,
): CalculationService {
  return Object.freeze({
    calculate: async (input: CalculateFormulaInput): Promise<CalculationResult> => {
      const formulaId = input.formulaId;
      if (
        typeof formulaId !== "string" ||
        formulaId.trim().length === 0 ||
        formulaId.length > 128 ||
        formulaId.trim() !== formulaId
      ) {
        throw invalidArgument("formulaId must be a trimmed, non-empty string of at most 128 characters.");
      }

      const descriptor = catalog.getFormulaDescriptor(formulaId);
      if (descriptor === undefined) {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_FOUND",
          message: "The requested formula ID is not present in the QuantiFi catalogue.",
        });
      }
      if (descriptor.implementationStatus !== "implemented") {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_IMPLEMENTED",
          message: "The requested formula is not implemented in the QuantiFi SDK.",
        });
      }

      const executor = registry.get(formulaId);
      if (executor === undefined) {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_EXECUTABLE",
          message: "The formula is discoverable but has no approved MCP executor.",
        });
      }

      assertDescriptorMatchesExecutor(descriptor, executor);

      if (
        descriptor.validationStatus === "pending" &&
        (executor.validationPolicy !== "allow-pending" ||
          executor.pendingValidationRationale === undefined)
      ) {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_VALIDATED",
          message: "This formula is implemented but has not completed independent validation.",
        });
      }

      const normalizedInputs = normalizeInputs(input.inputs);
      const inputBytes = Buffer.byteLength(JSON.stringify(normalizedInputs), "utf8");
      if (inputBytes > CALCULATION_LIMITS.maximumInputBytes) {
        throw resourceLimit("Calculation inputs exceed the configured size limit.");
      }
      if (!executionGate.tryAcquire()) {
        throw resourceLimit("The calculation service is at its concurrent execution limit.");
      }

      try {
        let rawResult: JsonValue;
        try {
          rawResult = await runner.execute(formulaId, normalizedInputs);
        } catch (error) {
          if (error instanceof QuantiFiMcpError) throw error;
          throw new QuantiFiMcpError({
            code: "DEPENDENCY_ERROR",
            message: "The QuantiFi calculation could not be completed.",
          });
        }

        const result = serializeMcpResult(rawResult);
        const outputBytes = Buffer.byteLength(JSON.stringify(result), "utf8");
        if (outputBytes > CALCULATION_LIMITS.maximumOutputBytes) {
          throw resourceLimit("Calculation output exceeds the configured size limit.");
        }

        return Object.freeze({
          formulaId: descriptor.id,
          formulaName: descriptor.name,
          validationStatus: descriptor.validationStatus,
          ...(descriptor.validationStatus === "pending"
            ? { validationNotice: "This formula is implemented, but independent validation is still pending." }
            : {}),
          result,
        });
      } finally {
        executionGate.release();
      }
    },
  });
}

function assertDescriptorMatchesExecutor(
  descriptor: CatalogFormulaDescriptor,
  executor: RegisteredFormulaExecutor,
): void {
  if (descriptor.mcpCompatibility !== "direct") {
    throw notExecutable();
  }

  const operation = descriptor.operations.find((candidate) => (
    candidate.mcpCompatibility === "direct" &&
    candidate.mapping === "exact" &&
    candidate.publicApi.importPath === executor.publicApi.importPath &&
    candidate.publicApi.exportName === executor.publicApi.exportName &&
    candidate.publicApi.memberName === executor.publicApi.memberName &&
    candidate.publicApi.memberKind === executor.publicApi.memberKind
  ));

  if (
    operation === undefined ||
    operation.parameters.length !== executor.inputParameterNames.length ||
    operation.parameters.some((parameter, index) => (
      parameter.name !== executor.inputParameterNames[index] ||
      parameter.optional ||
      parameter.rest ||
      !parameter.type.mcpSerializable
    )) ||
    !operation.returns.mcpSerializable
  ) {
    throw notExecutable();
  }
}

function normalizeInputs(value: unknown): JsonObject {
  const normalized = serializeMcpResult(value);
  if (typeof normalized !== "object" || normalized === null || Array.isArray(normalized)) {
    throw invalidArgument("Formula inputs must be a JSON object.");
  }
  return normalized as JsonObject;
}

function notExecutable(): QuantiFiMcpError {
  return new QuantiFiMcpError({
    code: "FORMULA_NOT_EXECUTABLE",
    message: "The formula descriptor does not match a statically approved, directly serializable executor.",
  });
}

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}

function resourceLimit(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "RESOURCE_LIMIT_EXCEEDED", message });
}
