import {
  FORMULA_CATALOG_SCHEMA_VERSION,
  getFormulaCatalogStats,
  getFormulaDescriptor,
  listFormulaCatalog,
  listFormulaDomains,
  searchFormulaCatalog,
} from "@thezelijah/quanti-fi/catalog";
import type {
  CatalogListOptions,
  FormulaCatalogPort,
} from "../../application/catalog/catalog-port.js";

/**
 * Creates the adapter over QuantiFi's published, immutable formula catalogue.
 * It imports only the documented catalogue subpath and remains the sole QuantiFi boundary.
 */
export function createQuantiFiCatalogAdapter(): FormulaCatalogPort {
  return Object.freeze({
    schemaVersion: FORMULA_CATALOG_SCHEMA_VERSION,
    getStats: () => getFormulaCatalogStats(),
    listDomains: () => listFormulaDomains(),
    listFormulaCatalog: (options?: CatalogListOptions) => options === undefined
      ? listFormulaCatalog()
      : listFormulaCatalog(options),
    getFormulaDescriptor: (formulaId: string) => getFormulaDescriptor(formulaId),
    searchFormulaCatalog: (query: string, options?: CatalogListOptions) => options === undefined
      ? searchFormulaCatalog(query)
      : searchFormulaCatalog(query, options),
  });
}
