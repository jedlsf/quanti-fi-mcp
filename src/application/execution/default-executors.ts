import { GENERATED_FORMULA_EXECUTORS } from "../../adapters/quanti-fi/generated-executors.js";
import { createFormulaExecutorRegistry } from "../../registry/executor-registry.js";

/**
 * Creates the default static SDK operation allowlist.
 *
 * The generated module contains compile-time imports and direct calls to the
 * public QuantiFi SDK. Catalogue metadata is used at build time only; no
 * runtime reflection, property-name dispatch, or dynamic import is performed.
 *
 * @returns Immutable registry of supported operations from implemented SDK formulas.
 */
export function createDefaultFormulaExecutorRegistry() {
  return createFormulaExecutorRegistry(GENERATED_FORMULA_EXECUTORS);
}
