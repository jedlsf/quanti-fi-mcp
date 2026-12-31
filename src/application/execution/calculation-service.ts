import { Buffer } from "node:buffer";
import type { CatalogFormulaDescriptor, FormulaCatalogPort } from "../catalog/catalog-port.js";
import type { JsonObject, JsonValue } from "../../core/types/json.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import { unknownFormulaIdMessage } from "../catalog/formula-id-suggestions.js";
import { serializeMcpResult } from "../../adapters/serialization/index.js";
import type { FormulaExecutorRegistry, RegisteredFormulaExecutor } from "../../registry/executor-registry.js";
import { isSupportedCatalogWireType } from "./catalog-operation-executor.js";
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
  /** Exact stable formula ID from the upstream QuantiFi catalogue. */
  readonly formulaId: string;
  /** Exact SDK operation ID; required when the formula maps to multiple operations. */
  readonly operationId?: string;
  /** Untrusted JSON object containing the selected operation's named arguments. */
  readonly inputs: unknown;
}

/** Normalized calculation response returned to MCP clients. */
export interface CalculationResult {
  /** Canonical upstream formula ID. */
  readonly formulaId: string;
  /** Canonical upstream formula name. */
  readonly formulaName: string;
  /** Exact SDK operation ID selected for this calculation. */
  readonly operationId: string;
  /** Human-readable SDK operation name. */
  readonly operationName: string;
  /** Upstream validation status, preserved without modification. */
  readonly validationStatus: CatalogFormulaDescriptor["validationStatus"];
  /** Present when the upstream status is pending independent validation. */
  readonly validationNotice?: string;
  /** Bounded, losslessly serialized result returned by the SDK operation. */
  readonly result: JsonValue;
}

/** Application use case for explicitly registered QuantiFi calculations. */
export interface CalculationService {
  /** Validates and executes one operation from the generated static allowlist. */
  calculate(input: CalculateFormulaInput): Promise<CalculationResult>;
}

/**
 * Creates the generated, statically registered calculation use case.
 *
 * Inputs are normalized and size-checked in the parent process. Each trusted
 * operation is invoked in a fresh child process with bounded execution and
 * output. A process-wide gate prevents stateless HTTP requests from multiplying
 * the concurrency budget by creating separate MCP server instances.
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

      if (
        input.operationId !== undefined &&
        (typeof input.operationId !== "string" || input.operationId.trim() !== input.operationId ||
          input.operationId.length === 0 || input.operationId.length > 256)
      ) {
        throw invalidArgument("operationId must be a trimmed, non-empty string of at most 256 characters.");
      }

      const formula = catalog.getFormulaDescriptor(formulaId);
      if (formula === undefined) {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_FOUND",
          message: unknownFormulaIdMessage(catalog, formulaId),
        });
      }
      if (formula.implementationStatus !== "implemented") {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_IMPLEMENTED",
          message: "The requested formula is not implemented in the QuantiFi SDK.",
        });
      }

      const availableOperations = registry.listOperations(formulaId);
      const executor = registry.get(formulaId, input.operationId);
      if (executor === undefined) {
        const operationGuidance = availableOperations.length > 0
          ? " Available operationId values: " +
            availableOperations.map((operation) => operation.operationId).join(", ") +
            ". Copy an exact value from quanti_fi_describe_formula; do not repeat formulaId as operationId."
          : "";
        if (input.operationId === undefined && availableOperations.length > 1) {
          throw new QuantiFiMcpError({
            code: "FORMULA_NOT_EXECUTABLE",
            message: "This formula maps to multiple executable SDK operations. Supply one exact operationId from the formula descriptor." + operationGuidance,
          });
        }
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_EXECUTABLE",
          message: (input.operationId === undefined
            ? "The formula is discoverable but has no approved MCP executor."
            : "The requested operationId is not registered for this formula.") + operationGuidance,
        });
      }

      assertDescriptorMatchesExecutor(formula, executor);

      if (
        formula.validationStatus === "pending" &&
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
          rawResult = await runner.execute(formulaId, normalizedInputs, executor.operationId);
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
          formulaId: formula.id,
          formulaName: formula.name,
          operationId: executor.operationId,
          operationName: executor.operationName,
          validationStatus: formula.validationStatus,
          ...(formula.validationStatus === "pending"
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
  formula: CatalogFormulaDescriptor,
  executor: RegisteredFormulaExecutor,
): void {
  const operation = formula.operations.find((candidate) => (
    candidate.operationId === executor.operationId &&
    (candidate.mcpCompatibility === "direct" || candidate.mcpCompatibility === "adapter-required") &&
    candidate.mapping !== "unresolved" &&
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
      !isSupportedCatalogWireType(parameter.type)
    )) ||
    !isSupportedCatalogWireType(operation.returns)
  ) {
    throw new QuantiFiMcpError({
      code: "FORMULA_NOT_EXECUTABLE",
      message: "The generated operation does not match the installed QuantiFi SDK descriptor.",
    });
  }
}

function normalizeInputs(value: unknown): JsonObject {
  const normalized = serializeMcpResult(value);
  if (typeof normalized !== "object" || normalized === null || Array.isArray(normalized)) {
    throw invalidArgument("Formula inputs must be a JSON object.");
  }
  return normalized as JsonObject;
}

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}

function resourceLimit(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "RESOURCE_LIMIT_EXCEEDED", message });
}
