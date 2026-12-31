import { McpServer } from "@modelcontextprotocol/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCatalogService } from "../../../src/application/catalog/catalog-service.js";
import { createFakeCatalog } from "../../fixtures/catalog.js";
import { registerCatalogTools } from "../../../src/server/tools/catalog-tools.js";

describe("registerCatalogTools", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("registers five distinct read-only catalogue tools", () => {
    const server = new McpServer({ name: "test-quanti-fi", version: "0.0.0" });
    const registration = vi.spyOn(server, "registerTool");

    registerCatalogTools(server, createCatalogService(createFakeCatalog()));

    const names = registration.mock.calls.map((call) => call[0]);
    expect(names).toEqual([
      "quanti_fi_get_info",
      "quanti_fi_list_domains",
      "quanti_fi_list_formulas",
      "quanti_fi_search_formulas",
      "quanti_fi_describe_formula",
    ]);
    expect(names).not.toContain("quanti_fi_calculate");
  });
});
