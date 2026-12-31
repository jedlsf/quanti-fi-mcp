import type { FormulaCatalogPort } from "./catalog-port.js";

/**
 * Suggests canonical formula IDs when a caller supplies a truncated ID.
 * Suggestions are restricted to implemented upstream catalogue entries.
 */
export function suggestFormulaIds(
  catalog: Pick<FormulaCatalogPort, "listFormulaCatalog">,
  requestedFormulaId: string,
): readonly string[] {
  const requested = requestedFormulaId.toLocaleUpperCase("en");
  const candidates = catalog.listFormulaCatalog({
    implementationStatus: "implemented",
  }).map((formula) => formula.id);

  const matches = candidates.filter((formulaId) => {
    const candidate = formulaId.toLocaleUpperCase("en");
    return candidate.startsWith(requested) || requested.startsWith(candidate);
  });

  return Object.freeze(matches.slice(0, 3));
}

/** Creates a safe, actionable error message without exposing implementation details. */
export function unknownFormulaIdMessage(
  catalog: Pick<FormulaCatalogPort, "listFormulaCatalog">,
  requestedFormulaId: string,
): string {
  const suggestions = suggestFormulaIds(catalog, requestedFormulaId);
  if (suggestions.length > 0) {
    return "The requested formula ID is not present in the QuantiFi catalogue. Did you mean: " +
      suggestions.join(", ") +
      "? Copy the complete formula ID exactly from quanti_fi_search_formulas or quanti_fi_describe_formula.";
  }
  return "The requested formula ID is not present in the QuantiFi catalogue. Search with quanti_fi_search_formulas and copy an exact formula ID; do not abbreviate it.";
}
