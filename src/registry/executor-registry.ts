import { QuantiFiMcpError } from "../core/errors/quanti-fi-mcp-error.js";

/** Typed definition for one explicitly approved formula executor. */
export interface FormulaExecutorDefinition<TInput, TResult> {
  /** Stable formula identifier owned by the upstream QuantiFi catalogue. */
  readonly formulaId: string;
  /** Validates and converts untrusted wire input into the operation's exact input type. */
  readonly parseInput: (value: unknown) => TInput;
  /** Invokes one statically selected public SDK operation. */
  readonly execute: (input: TInput) => TResult | Promise<TResult>;
}

/**
 * Type-erased registry entry. Its only untyped boundary is execute(unknown),
 * which always runs the formula-specific parser before the typed implementation.
 */
export interface RegisteredFormulaExecutor {
  readonly formulaId: string;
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
 * @param definition Statically selected formula handler and its input parser.
 * @returns Frozen registry entry that validates unknown input before execution.
 * @throws QuantiFiMcpError When the formula ID or handler definition is invalid.
 */
export function createRegisteredFormulaExecutor<TInput, TResult>(
  definition: FormulaExecutorDefinition<TInput, TResult>,
): RegisteredFormulaExecutor {
  assertFormulaId(definition.formulaId);
  if (typeof definition.parseInput !== "function" || typeof definition.execute !== "function") {
    throw invalidArgument("Formula executor requires an input parser and execute function.");
  }

  return Object.freeze({
    formulaId: definition.formulaId,
    execute: async (value: unknown): Promise<unknown> => {
      const input = definition.parseInput(value);
      return definition.execute(input);
    },
  });
}

/**
 * Creates a read-only formula-ID registry from explicit executor wrappers.
 *
 * No catalogue is read and no handler is inferred. The empty default is intentional:
 * calculation capability remains unavailable until a later phase explicitly registers
 * reviewed, parity-tested operations.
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

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}
