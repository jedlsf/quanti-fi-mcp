import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import type { CatalogService } from "../../application/catalog/catalog-service.js";

/** Convert a JSON object to both MCP text and structured tool content. */
function successResult(value: Record<string, unknown>) {
  const serialized = JSON.stringify(value);
  return {
    content: [{ type: "text" as const, text: serialized ?? "{}" }],
    structuredContent: value,
  };
}

/** Return only controlled messages at the public tool boundary. */
function errorResult(error: unknown) {
  const message = error instanceof QuantiFiMcpError
    ? error.message
    : "The request could not be completed.";
  return {
    isError: true,
    content: [{ type: "text" as const, text: message }],
  };
}

/**
 * Register the four stable, read-only QuantiFi catalogue discovery tools.
 * @param server MCP server that receives the tool registrations.
 * @param catalog Application service used to answer discovery requests.
 * @returns Nothing; the supplied server is updated with the tool registrations.
 */
export function registerCatalogTools(server: McpServer, catalog: CatalogService): void {
  server.registerTool(
    "quanti_fi_get_info",
    {
      description: "Return QuantiFi MCP server, SDK, catalogue compatibility, and discovery capability information.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({}).strict(),
    },
    async () => {
      try {
        return successResult({ ...catalog.getInfo() });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "quanti_fi_list_domains",
    {
      description: "List QuantiFi financial domains, mathematical foundations, and cross-cutting capabilities with implemented formula counts.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        includeFoundations: z.boolean().default(true),
        includeTaxCapability: z.boolean().default(true),
      }).strict(),
    },
    async (input) => {
      try {
        const domains = catalog.listDomains(input);
        return successResult({ domains, count: domains.length });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "quanti_fi_search_formulas",
    {
      description: "Search implemented QuantiFi formula metadata. This discovers formula contracts; it does not execute them.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        query: z.string().trim().min(1).max(200),
        domainId: z.string().trim().min(1).max(64).optional(),
      }).strict(),
    },
    async (input) => {
      try {
        const results = catalog.searchFormulas({
          query: input.query,
          ...(input.domainId === undefined ? {} : { domainId: input.domainId }),
        });
        return successResult({ query: input.query, results, count: results.length });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "quanti_fi_describe_formula",
    {
      description: "Return the exact upstream descriptor for one implemented QuantiFi formula ID.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        formulaId: z.string().trim().min(1).max(128),
      }).strict(),
    },
    async (input) => {
      try {
        return successResult({ formula: catalog.describeFormula(input.formulaId) });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
