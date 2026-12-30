import { Buffer } from "node:buffer";
import { performance } from "node:perf_hooks";
import type { CatalogFormulaDescriptor, FormulaCatalogPort } from "../catalog/catalog-port.js";
import type { JsonObject, JsonValue } from "../../core/types/json.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import { serializeMcpResult } from "../../adapters/serialization/index.js";
import type { FormulaExecutorRegistry, RegisteredFormulaExecutor } from "../../registry/executor-registry.js";

/** Untrusted formula invocation accepted from the MCP boundary. */
export interface CalculateFormulaInput {
  readonly formulaId: string;
  readonly inputs: unknown;
}

/** Normalized calculation response returned to MCP clients. */
export interface CalculationResult {
  readonly formulaId: string;
  readonly formulaName: string;
  readonly validationStatus: CatalogFormulaDescriptor["validationStatus"];
  readonly validationNotice?: string;
  readonly result: JsonValue;
}

/** Application use case for explicitly registered QuantiFi calculations. */
export interface CalculationService {
  calculate(input: CalculateFormulaInput): Promise<CalculationResult>;
}

/** Resource budgets for the intentionally small Phase 5 execution surface. */
export const CALCULATION_LIMITS = Object.freeze({
  maximumInputBytes: 16_384,
  maximumConcurrentExecutions: 4,
  maximumElapsedMilliseconds: 2_500,
});

/**
 * Creates the statically registered calculation use case.
 *
 * Inputs are first normalized through the bounded JSON serializer. Formula
 * registration, operation identity, implementation status, validation policy,
 * and exact parameter names are checked before invocation.
 */
export function createCalculationService(
  catalog: FormulaCatalogPort,
  registry: FormulaExecutorRegistry,
): CalculationService {
  let activeExecutions = 0;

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
      if (activeExecutions >= CALCULATION_LIMITS.maximumConcurrentExecutions) {
        throw resourceLimit("The calculation service is at its concurrent execution limit.");
      }

      activeExecutions += 1;
      try {
        const startedAt = performance.now();
        let rawResult: unknown;
        try {
          rawResult = await executor.execute(normalizedInputs);
        } catch (error) {
          if (error instanceof QuantiFiMcpError) throw error;
          throw new QuantiFiMcpError({
            code: "DEPENDENCY_ERROR",
            message: "The QuantiFi calculation could not be completed.",
          });
        }

        if (performance.now() - startedAt > CALCULATION_LIMITS.maximumElapsedMilliseconds) {
          throw resourceLimit("The calculation exceeded its elapsed-time budget.");
        }

        const result = serializeMcpResult(rawResult);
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
        activeExecutions -= 1;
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
