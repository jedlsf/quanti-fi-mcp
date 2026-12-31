import { describe, expect, it } from "vitest";
import { createCatalogService } from "../../../../src/application/catalog/catalog-service.js";
import { QuantiFiMcpError } from "../../../../src/core/errors/quanti-fi-mcp-error.js";
import { createFakeCatalog, plannedFormula, sampleFormula } from "../../../fixtures/catalog.js";

function expectIntegrationError(action: () => unknown, code: string): void {
  let caught: unknown;
  try {
    action();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(QuantiFiMcpError);
  expect((caught as QuantiFiMcpError).code).toBe(code);
}

describe("createCatalogService", () => {
  it("rejects an unsupported upstream catalogue schema", () => {
    expectIntegrationError(() => createCatalogService(createFakeCatalog("2.0.0")), "CATALOG_SCHEMA_INCOMPATIBLE");
  });

  it("returns runtime and SDK compatibility information without advertising execution by default", () => {
    const info = createCatalogService(createFakeCatalog()).getInfo();

    expect(info.sdkVersion).toBe("0.2.0");
    expect(info.catalogueSchemaVersion).toBe("1.0.0");
    expect(info.discoverableFormulaCount).toBe(1);
    expect(info.discoverableOperationCount).toBe(1);
    expect(info.calculationExecutionAvailable).toBe(false);
    expect(info.capabilities).toEqual(["catalogue.discovery", "formula.metadata"]);
  });

  it("advertises calculation capability only when the composed server opts in", () => {
    const info = createCatalogService(createFakeCatalog(), {
      calculationExecutionAvailable: true,
    }).getInfo();

    expect(info.calculationExecutionAvailable).toBe(true);
    expect(info.capabilities).toEqual([
      "catalogue.discovery",
      "formula.metadata",
      "formula.calculation",
    ]);
  });

  it("filters domain foundations and the cross-cutting Tax capability independently", () => {
    const service = createCatalogService(createFakeCatalog());
    expect(service.listDomains({
      includeFoundations: false,
      includeTaxCapability: false,
    }).map((domain) => domain.id)).toEqual(["basic-finance"]);
  });

  it("reports implemented counts without disclosing non-implemented catalogue counts", () => {
    const domain = createCatalogService(createFakeCatalog()).listDomains()[0];
    expect(domain?.discoverableFormulaCount).toBe(1);
    expect(domain).not.toHaveProperty("formulaCount");
  });

  it("includes mathematical foundations by default", () => {
    const ids = createCatalogService(createFakeCatalog()).listDomains().map((domain) => domain.id);
    expect(ids).toContain("statistics");
    expect(ids).toContain("tax");
  });

  it("returns implemented formulas only in discovery search", () => {
    const results = createCatalogService(createFakeCatalog()).searchFormulas({ query: "BF" });
    expect(results).toEqual([sampleFormula]);
    expect(results).not.toContain(plannedFormula);
  });

  it("falls back to individual search terms when a natural-language phrase has no exact match", () => {
    const results = createCatalogService(createFakeCatalog()).searchFormulas({
      query: "cagr compound",
    });
    expect(results).toEqual([sampleFormula]);
  });

  it("applies an exact domain filter during search", () => {
    const results = createCatalogService(createFakeCatalog()).searchFormulas({
      query: "CAGR",
      domainId: "basic-finance",
    });
    expect(results.map((formula) => formula.id)).toEqual(["BF.CAGR"]);
  });

  it("rejects blank and oversized search queries", () => {
    const service = createCatalogService(createFakeCatalog());
    expect(() => service.searchFormulas({ query: " " })).toThrow(QuantiFiMcpError);
    expect(() => service.searchFormulas({ query: "x".repeat(201) })).toThrow(QuantiFiMcpError);
  });

  it("rejects invalid domain identifiers", () => {
    const service = createCatalogService(createFakeCatalog());
    expect(() => service.searchFormulas({ query: "CAGR", domainId: " " })).toThrow(QuantiFiMcpError);
  });

  it("returns an exact upstream descriptor by stable ID", () => {
    expect(createCatalogService(createFakeCatalog()).describeFormula("BF.CAGR")).toBe(sampleFormula);
  });

  it("suggests a complete formula ID when the caller supplies a truncated ID", () => {
    const service = createCatalogService(createFakeCatalog());
    let caught: unknown;
    try {
      service.describeFormula("BF.CA");
    } catch (error) {
      caught = error;
    }

    expect(caught).toMatchObject({ code: "FORMULA_NOT_FOUND" });
    expect((caught as Error).message).toContain("BF.CAGR");
  });

  it("does not describe a planned formula as supported", () => {
    expectIntegrationError(
      () => createCatalogService(createFakeCatalog()).describeFormula("BF.PLANNED"),
      "FORMULA_NOT_IMPLEMENTED",
    );
  });

  it("returns a stable not-found error for unknown formula IDs", () => {
    expectIntegrationError(
      () => createCatalogService(createFakeCatalog()).describeFormula("BF.MISSING"),
      "FORMULA_NOT_FOUND",
    );
  });
});
