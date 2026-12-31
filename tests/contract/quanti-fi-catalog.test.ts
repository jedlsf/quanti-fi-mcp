import { describe, expect, it } from "vitest";
import { createQuantiFiCatalogAdapter } from "../../src/adapters/quanti-fi/catalog.js";
import { SUPPORTED_CATALOG_SCHEMA_VERSION } from "../../src/config/version.js";

describe("QuantiFi 0.2.0 catalogue contract", () => {
  it("exposes the exact supported schema version and non-empty domain metadata", () => {
    const catalog = createQuantiFiCatalogAdapter();

    expect(catalog.schemaVersion).toBe(SUPPORTED_CATALOG_SCHEMA_VERSION);
    expect(catalog.listDomains().length).toBeGreaterThan(0);
  });

  it("keeps domain formula counts consistent with aggregate catalogue statistics", () => {
    const catalog = createQuantiFiCatalogAdapter();
    const domainFormulaCount = catalog.listDomains()
      .reduce((total, domain) => total + domain.formulaCount, 0);

    expect(domainFormulaCount).toBe(catalog.getStats().formulaCount);
  });

  it("supports exact descriptor lookup for every formula returned by a domain search", () => {
    const catalog = createQuantiFiCatalogAdapter();
    const domain = catalog.listDomains().find((item) => item.formulaCount > 0);

    expect(domain).toBeDefined();
    if (domain === undefined) return;

    const formulas = catalog.searchFormulaCatalog(domain.id, { domainId: domain.id });
    const identifiers = formulas.map((formula) => formula.id);

    expect(new Set(identifiers).size).toBe(identifiers.length);
    for (const formula of formulas) {
      expect(catalog.getFormulaDescriptor(formula.id)).toEqual(formula);
    }
  });
  it("enumerates every canonical formula descriptor across all SDK domains", () => {
    const catalog = createQuantiFiCatalogAdapter();
    const allFormulas = catalog.listFormulaCatalog();
    const formulasByDomain = catalog.listDomains().flatMap((domain) =>
      catalog.listFormulaCatalog({ domainId: domain.id }),
    );

    expect(allFormulas.length).toBe(catalog.getStats().formulaCount);
    expect(new Set(allFormulas.map((formula) => formula.id)).size).toBe(allFormulas.length);
    expect(formulasByDomain.map((formula) => formula.id).sort()).toEqual(
      allFormulas.map((formula) => formula.id).sort(),
    );
  });
});
