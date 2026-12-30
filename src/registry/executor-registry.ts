import { QuantiFiMcpError } from "../core/errors/quanti-fi-mcp-error.js";

/** Public SDK operation identity copied into a trusted static registration. */
export interface FormulaExecutorPublicApi {
  /** Exact public package import path for the trusted SDK operation. */
  readonly importPath: string;
  /** Name of the public SDK export containing the selected member. */
  readonly exportName: string;
  /** Exact public function or method name invoked by the executor. */
  readonly memberName: string;
  /** Whether the public operation is a function or static method. */
  readonly memberKind: "function" | "static-method";
}

/** Policy for a formula whose upstream independent validation status is pending. */
export type FormulaValidationPolicy = "validated-only" | "allow-pending";

/** Typed definition for one explicitly approved formula executor. */
export interface FormulaExecutorDefinition<TInput, TResult> {
  /** Stable formula identifier owned by the upstream QuantiFi catalogue. */
  readonly formulaId: string;
  /** Exact public API operation identity; it is checked against the live descriptor. */
  readonly publicApi: FormulaExecutorPublicApi;
  /** Exact input field names and order expected by the registered parser. */
  readonly inputParameterNames: readonly string[];
  /** Default is validated-only. Pending formulas require explicit per-entry opt-in. */
  readonly validationPolicy?: FormulaValidationPolicy;
  /** Required review rationale when validationPolicy is allow-pending. */
  readonly pendingValidationRationale?: string;
  /** Validates and converts untrusted wire input into the operation's exact input type. */
  readonly parseInput: (value: unknown) => TInput;
  /** Invokes one statically selected public SDK operation. */
  readonly execute: (input: TInput) => TResult | Promise<TResult>;
}

/**
 * Type-erased registry entry. Its unknown input boundary always runs the
 * formula-specific parser before invoking the typed implementation.
 */
export interface RegisteredFormulaExecutor {
  /** Exact stable formula ID to execute. */
  readonly formulaId: string;
  /** Public SDK operation identity and import location. */
  readonly publicApi: FormulaExecutorPublicApi;
  /** Exact required input parameter names in the order expected by the executor. */
  readonly inputParameterNames: readonly string[];
  /** Policy controlling whether a formula with pending upstream validation may execute. */
  readonly validationPolicy: FormulaValidationPolicy;
  /** Review rationale recorded for an explicitly permitted pending formula. */
  readonly pendingValidationRationale?: string;
  /** Calls the statically selected SDK operation with the validated input. */
  execute(value: unknown): Promise<unknown>;
}

/** Read-only exact lookup over explicitly registered formula executors. */
export interface FormulaExecutorRegistry {
  /** Returns the registered executor for an exact formula ID. */
  get(formulaId: string): RegisteredFormulaExecutor | undefined;
  /** Checks whether an exact formula ID is registered. */
  has(formulaId: string): boolean;
  /** Returns a stable snapshot of registered formula IDs. */
  listFormulaIds(): readonly string[];
}

/**
 * Creates a safe type-erased wrapper around one typed executor definition.
 * @param definition Statically selected formula handler, parser, and validation policy.
 * @returns Frozen registry entry that validates unknown input before execution.
 * @throws QuantiFiMcpError When the formula ID, API identity, or policy is invalid.
 */
export function createRegisteredFormulaExecutor<TInput, TResult>(
  definition: FormulaExecutorDefinition<TInput, TResult>,
): RegisteredFormulaExecutor {
  assertFormulaId(definition.formulaId);
  assertPublicApi(definition.publicApi);
  if (
    !Array.isArray(definition.inputParameterNames) ||
    definition.inputParameterNames.length === 0 ||
    definition.inputParameterNames.some((name) => typeof name !== "string" || name.trim() !== name || name.length === 0)
  ) {
    throw invalidArgument("Formula executor requires an explicit ordered input parameter list.");
  }
  if (typeof definition.parseInput !== "function" || typeof definition.execute !== "function") {
    throw invalidArgument("Formula executor requires an input parser and execute function.");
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

  const publicApi = Object.freeze({ ...definition.publicApi });
  const inputParameterNames = Object.freeze([...definition.inputParameterNames]);

  return Object.freeze({
    formulaId: definition.formulaId,
    publicApi,
    inputParameterNames,
    validationPolicy,
    ...(rationale === undefined ? {} : { pendingValidationRationale: rationale.trim() }),
    execute: async (value: unknown): Promise<unknown> => {
      const input = definition.parseInput(value);
      return definition.execute(input);
    },
  });
}

/**
 * Creates a read-only formula-ID registry from explicit executor wrappers.
 * No catalogue is read and no handler is inferred. Duplicate IDs fail closed.
 * @param executors Explicit executor wrappers to register.
 * @returns Registry with exact lookup and no mutation API.
 * @throws QuantiFiMcpError When an ID is invalid or duplicated.
 */
export function createFormulaExecutorRegistry(
  executors: readonly RegisteredFormulaExecutor[] = [],
): FormulaExecutorRegistry {
  const entries = new Map<string, RegisteredFormulaExecutor>();

  for (const executor of executors) {
    if (typeof executor !== "object" || executor === null) {
      throw invalidArgument("Formula registry entries must be executor objects.");
    }
    assertFormulaId(executor.formulaId);
    assertPublicApi(executor.publicApi);
    if (typeof executor.execute !== "function") {
      throw invalidArgument("Formula registry entries must provide an execute function.");
    }
    if (entries.has(executor.formulaId)) {
      throw invalidArgument("Formula executor registry contains a duplicate formula ID.");
    }
    entries.set(executor.formulaId, executor);
  }

  const formulaIds = Object.freeze([...entries.keys()]);
  return Object.freeze({
    get: (formulaId: string): RegisteredFormulaExecutor | undefined => (
      typeof formulaId === "string" ? entries.get(formulaId) : undefined
    ),
    has: (formulaId: string): boolean => (
      typeof formulaId === "string" && entries.has(formulaId)
    ),
    listFormulaIds: (): readonly string[] => formulaIds,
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
