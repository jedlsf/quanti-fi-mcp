import { QuantiFiMcpError } from "../core/errors/quanti-fi-mcp-error.js";

/** Public SDK operation identity copied into a trusted static registration. */
export interface FormulaExecutorPublicApi {
  /** Documented QuantiFi package import path. */
  readonly importPath: string;
  /** Public SDK function name or owning class export name. */
  readonly exportName: string;
  /** Function name or static class member selected at build time. */
  readonly memberName: string;
  /** Whether the selected public API is a free function or static method. */
  readonly memberKind: "function" | "static-method";
}

/** Execution policy for an operation whose independent upstream validation is pending. */
export type FormulaValidationPolicy = "validated-only" | "allow-pending";

/** Typed definition for one explicitly selected public SDK operation. */
export interface FormulaExecutorDefinition<TInput, TResult> {
  /** Stable formula identifier owned by the upstream QuantiFi catalogue. */
  readonly formulaId: string;
  /** Stable operation identifier within the formula descriptor. */
  readonly operationId?: string;
  /** Human-readable name of the selected SDK operation. */
  readonly operationName?: string;
  /** Exact public SDK operation identity; checked against the live descriptor. */
  readonly publicApi: FormulaExecutorPublicApi;
  /** Exact input parameter names and order expected by the parser. */
  readonly inputParameterNames: readonly string[];
  /** Validation policy; pending validation requires explicit opt-in. */
  readonly validationPolicy?: FormulaValidationPolicy;
  /** Required 20–500 character rationale when pending validation is allowed. */
  readonly pendingValidationRationale?: string;
  /** Validates and converts untrusted wire input into the operation's exact input type. */
  readonly parseInput: (value: unknown) => TInput;
  /** Invokes the statically selected SDK operation with validated inputs. */
  readonly execute: (input: TInput) => TResult | Promise<TResult>;
}

/** Type-erased registered operation; its untrusted input is always parsed first. */
export interface RegisteredFormulaExecutor {
  /** Exact stable formula identifier. */
  readonly formulaId: string;
  /** Exact stable operation identifier within the formula. */
  readonly operationId: string;
  /** Human-readable operation name. */
  readonly operationName: string;
  /** Public SDK operation identity and import location. */
  readonly publicApi: FormulaExecutorPublicApi;
  /** Exact input parameter names in the SDK declaration's order. */
  readonly inputParameterNames: readonly string[];
  /** Policy controlling execution while upstream validation remains pending. */
  readonly validationPolicy: FormulaValidationPolicy;
  /** Recorded rationale required when pending validation is explicitly allowed. */
  readonly pendingValidationRationale?: string;
  /** Parses the supplied untrusted wire value, then invokes the trusted operation. */
  execute(value: unknown): Promise<unknown>;
}

/** Read-only exact lookup over the generated, statically bound operation allowlist. */
export interface FormulaExecutorRegistry {
  /**
   * Exact lookup. Without operationId, returns an executor only when the formula
   * has exactly one registered operation.
   */
  get(formulaId: string, operationId?: string): RegisteredFormulaExecutor | undefined;
  /** Checks an exact operation, or whether any operation is registered for the formula. */
  has(formulaId: string, operationId?: string): boolean;
  /** Returns unique formula IDs in first-registration order. */
  listFormulaIds(): readonly string[];
  /** Lists all registered operations, optionally restricted to one formula ID. */
  listOperations(formulaId?: string): readonly RegisteredFormulaExecutor[];
}

/**
 * Creates a type-erased wrapper around one statically selected SDK operation.
 * @param definition Trusted operation call, input parser, and validation policy.
 * @returns Frozen operation that validates unknown input before calling the SDK.
 * @throws QuantiFiMcpError When the formula ID, API identity, or policy is invalid.
 */
export function createRegisteredFormulaExecutor<TInput, TResult>(
  definition: FormulaExecutorDefinition<TInput, TResult>,
): RegisteredFormulaExecutor {
  assertFormulaId(definition.formulaId);
  assertPublicApi(definition.publicApi);
  if (
    !Array.isArray(definition.inputParameterNames) ||
    definition.inputParameterNames.some((name) => typeof name !== "string" || name.trim() !== name || name.length === 0)
  ) {
    throw invalidArgument("Formula executor requires an explicit ordered input parameter list.");
  }
  if (typeof definition.parseInput !== "function" || typeof definition.execute !== "function") {
    throw invalidArgument("Formula executor requires an input parser and execute function.");
  }

  const operationId = definition.operationId ?? definition.formulaId;
  const operationName = definition.operationName ?? definition.publicApi.memberName;
  assertOperationId(operationId);
  if (typeof operationName !== "string" || operationName.trim().length === 0 || operationName.length > 256) {
    throw invalidArgument("Formula executor requires a bounded operation name.");
  }

  const validationPolicy = definition.validationPolicy ?? "validated-only";
  if (validationPolicy !== "validated-only" && validationPolicy !== "allow-pending") {
    throw invalidArgument("Formula executor validation policy is unsupported.");
  }

  const rationale = definition.pendingValidationRationale;
  if (validationPolicy === "allow-pending") {
    if (typeof rationale !== "string" || rationale.trim().length < 20 || rationale.trim().length > 500) {
      throw invalidArgument("Allowing pending validation requires a 20–500 character review rationale.");
    }
  }

  return Object.freeze({
    formulaId: definition.formulaId,
    operationId,
    operationName,
    publicApi: Object.freeze({ ...definition.publicApi }),
    inputParameterNames: Object.freeze([...definition.inputParameterNames]),
    validationPolicy,
    ...(rationale === undefined ? {} : { pendingValidationRationale: rationale.trim() }),
    execute: async (value: unknown): Promise<unknown> => definition.execute(definition.parseInput(value)),
  });
}

/**
 * Creates an immutable registry; multiple operations may share one formula ID.
 * @param executors Explicit executor wrappers to register.
 * @returns Registry with exact lookup and no mutation API.
 * @throws QuantiFiMcpError When a formula/operation pair is invalid or duplicated.
 */
export function createFormulaExecutorRegistry(
  executors: readonly RegisteredFormulaExecutor[] = [],
): FormulaExecutorRegistry {
  const entries = new Map<string, RegisteredFormulaExecutor>();
  const operationKeys = new Set<string>();

  for (const executor of executors) {
    if (typeof executor !== "object" || executor === null) {
      throw invalidArgument("Formula registry entries must be executor objects.");
    }
    assertFormulaId(executor.formulaId);
    assertOperationId(executor.operationId);
    assertPublicApi(executor.publicApi);
    if (typeof executor.execute !== "function") {
      throw invalidArgument("Formula registry entries must provide an execute function.");
    }

    const key = executor.formulaId + "\u0000" + executor.operationId;
    if (operationKeys.has(key)) {
      throw invalidArgument("Formula executor registry contains a duplicate operation ID for one formula.");
    }
    operationKeys.add(key);
    entries.set(key, executor);
  }

  const operations = Object.freeze([...entries.values()]);
  const formulaIds = Object.freeze([...new Set(operations.map((entry) => entry.formulaId))]);
  const byFormula = new Map<string, readonly RegisteredFormulaExecutor[]>();
  for (const formulaId of formulaIds) {
    byFormula.set(formulaId, Object.freeze(operations.filter((entry) => entry.formulaId === formulaId)));
  }

  return Object.freeze({
    get: (formulaId: string, operationId?: string): RegisteredFormulaExecutor | undefined => {
      if (typeof formulaId !== "string") return undefined;
      if (operationId !== undefined) return entries.get(formulaId + "\u0000" + operationId);
      const matches = byFormula.get(formulaId);
      return matches?.length === 1 ? matches[0] : undefined;
    },
    has: (formulaId: string, operationId?: string): boolean => {
      if (typeof formulaId !== "string") return false;
      if (operationId !== undefined) return entries.has(formulaId + "\u0000" + operationId);
      return (byFormula.get(formulaId)?.length ?? 0) > 0;
    },
    listFormulaIds: (): readonly string[] => formulaIds,
    listOperations: (formulaId?: string): readonly RegisteredFormulaExecutor[] => (
      formulaId === undefined ? operations : byFormula.get(formulaId) ?? Object.freeze([])
    ),
  });
}

function assertFormulaId(value: string): void {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > 128 ||
    value.trim() !== value ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw invalidArgument("Formula ID must be a trimmed, non-empty string of at most 128 characters.");
  }
}

function assertOperationId(value: string): void {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > 256 ||
    value.trim() !== value ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw invalidArgument("Operation ID must be a trimmed, non-empty string of at most 256 characters.");
  }
}

function assertPublicApi(value: FormulaExecutorPublicApi): void {
  if (
    typeof value !== "object" ||
    value === null ||
    typeof value.importPath !== "string" ||
    value.importPath.length === 0 ||
    typeof value.exportName !== "string" ||
    value.exportName.length === 0 ||
    typeof value.memberName !== "string" ||
    value.memberName.length === 0 ||
    (value.memberKind !== "function" && value.memberKind !== "static-method")
  ) {
    throw invalidArgument("Formula executor requires a complete public API operation identity.");
  }
}

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}
