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

  it("reports complete catalogue counts separately from executable coverage", () => {
    const info = createCatalogService(createFakeCatalog()).getInfo();

    expect(info.sdkVersion).toBe("0.2.0");
    expect(info.catalogueSchemaVersion).toBe("1.0.0");
    expect(info.catalogueFormulaCount).toBe(2);
    expect(info.implementedFormulaCount).toBe(1);
    expect(info.validatedFormulaCount).toBe(0);
    expect(info.plannedFormulaCount).toBe(1);
    expect(info.deferredFormulaCount).toBe(0);
    expect(info.catalogueOperationCount).toBe(2);
    expect(info.discoverableFormulaCount).toBe(1);
    expect(info.discoverableOperationCount).toBe(1);
    expect(info.executableFormulaCount).toBe(0);
    expect(info.executableOperationCount).toBe(0);
    expect(info.nonExecutableImplementedOperationCount).toBe(1);
    expect(info.calculationExecutionAvailable).toBe(false);
    expect(info.batchCalculationAvailable).toBe(false);
    expect(info.capabilities).toEqual(["catalogue.discovery", "formula.metadata"]);
  });

  it("advertises calculation and batch capabilities only when static executors are present", () => {
    const info = createCatalogService(createFakeCatalog(), {
      calculationExecutionAvailable: true,
      executableFormulaCount: 1,
      executableOperationCount: 1,
    }).getInfo();

    expect(info.calculationExecutionAvailable).toBe(true);
    expect(info.batchCalculationAvailable).toBe(true);
    expect(info.executableFormulaCount).toBe(1);
    expect(info.executableOperationCount).toBe(1);
    expect(info.nonExecutableImplementedOperationCount).toBe(0);
    expect(info.capabilities).toEqual([
      "catalogue.discovery",
      "formula.metadata",
      "formula.calculation",
      "formula.batch_calculation",
    ]);
  });

  it("filters domain foundations and cross-cutting capabilities independently", () => {
    const service = createCatalogService(createFakeCatalog());
    expect(service.listDomains({
      includeFoundations: false,
      includeTaxCapability: false,
    }).map((domain) => domain.id)).toEqual(["basic-finance"]);
  });

  it("reports total and implementation-state counts for each domain", () => {
    const domain = createCatalogService(createFakeCatalog()).listDomains()[0];
    expect(domain).toMatchObject({
      formulaCount: 2,
      discoverableFormulaCount: 1,
      implementedFormulaCount: 1,
      inProgressFormulaCount: 0,
      plannedFormulaCount: 1,
      deferredFormulaCount: 0,
      validatedFormulaCount: 0,
    });
  });

  it("includes mathematical foundations and cross-cutting capabilities by default", () => {
    const ids = createCatalogService(createFakeCatalog()).listDomains().map((domain) => domain.id);
    expect(ids).toContain("statistics");
    expect(ids).toContain("tax");
  });

  it("enumerates all formula states when no implementation filter is supplied", () => {
    const result = createCatalogService(createFakeCatalog()).listFormulas();

    expect(result.total).toBe(2);
    expect(result.formulas).toEqual([sampleFormula, plannedFormula]);
    expect(result.hasMore).toBe(false);
  });

  it("filters complete catalogue enumeration by domain and implementation state", () => {
    const result = createCatalogService(createFakeCatalog()).listFormulas({
      domainId: "basic-finance",
      implementationStatus: "planned",
    });

    expect(result.formulas).toEqual([plannedFormula]);
    expect(result.total).toBe(1);
  });

  it("paginates catalogue descriptors and reports whether more results remain", () => {
    const firstPage = createCatalogService(createFakeCatalog()).listFormulas({ offset: 0, limit: 1 });
    const secondPage = createCatalogService(createFakeCatalog()).listFormulas({ offset: 1, limit: 1 });

    expect(firstPage.formulas).toEqual([sampleFormula]);
    expect(firstPage.hasMore).toBe(true);
    expect(secondPage.formulas).toEqual([plannedFormula]);
    expect(secondPage.hasMore).toBe(false);
  });

  it("rejects invalid list filters and pagination values", () => {
    const service = createCatalogService(createFakeCatalog());
    expect(() => service.listFormulas({ domainId: " " })).toThrow(QuantiFiMcpError);
    expect(() => service.listFormulas({ offset: -1 })).toThrow(QuantiFiMcpError);
    expect(() => service.listFormulas({ limit: 101 })).toThrow(QuantiFiMcpError);
  });

  it("searches implemented formulas only by default", () => {
    const results = createCatalogService(createFakeCatalog()).searchFormulas({ query: "BF" });
    expect(results).toEqual([sampleFormula]);
    expect(results).not.toContain(plannedFormula);
  });

  it("searches non-implemented metadata when an explicit implementation state is supplied", () => {
    const results = createCatalogService(createFakeCatalog()).searchFormulas({
      query: "planned",
      implementationStatus: "planned",
    });
    expect(results).toEqual([plannedFormula]);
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

  it("rejects invalid domain identifiers in search", () => {
    const service = createCatalogService(createFakeCatalog());
    expect(() => service.searchFormulas({ query: "CAGR", domainId: " " })).toThrow(QuantiFiMcpError);
  });

  it("returns canonical descriptors for implemented and non-implemented formula IDs", () => {
    const service = createCatalogService(createFakeCatalog());
    expect(service.describeFormula("BF.CAGR")).toBe(sampleFormula);
    expect(service.describeFormula("BF.PLANNED")).toBe(plannedFormula);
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

  it("returns a stable not-found error for unknown formula IDs", () => {
    expectIntegrationError(
      () => createCatalogService(createFakeCatalog()).describeFormula("BF.MISSING"),
      "FORMULA_NOT_FOUND",
    );
  });
});
