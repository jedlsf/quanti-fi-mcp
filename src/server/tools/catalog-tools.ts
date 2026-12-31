import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import type { CatalogService } from "../../application/catalog/catalog-service.js";
import { createFormulaRequestTemplates } from "../../application/catalog/request-templates.js";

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
      description: "Search implemented QuantiFi formula metadata. Exact phrase search is attempted first; when it has no results, multi-word queries are searched by their individual terms. Prefer concise terms such as margin, markup, price, or cost. This discovers formula contracts; it does not execute them.",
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
      description: "Return the exact upstream descriptor plus copyable calculation request templates for one implemented QuantiFi formula ID. Copy formulaId and operationId exactly; never abbreviate them. The request template preserves the SDK parameter names and nested object structure. Replace every illustrative value with caller-supplied values before calculating.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        formulaId: z.string().trim().min(1).max(128),
      }).strict(),
    },
    async (input) => {
      try {
        const formula = catalog.describeFormula(input.formulaId);
        return successResult({
          formula,
          calculationGuide: {
            instructions: [
              "Copy formulaId and operationId exactly from the request template. Do not abbreviate either identifier.",
              "The inputs object is keyed by the SDK operation's parameter names, not by the nested object's property names.",
              "When the operation has one object parameter named input, place that object under inputs.input.",
              "Replace all illustrative values in the request template with the user's actual values.",
            ],
            moneyWireFormat: {
              __type: "MajikMoney",
              amount: "Canonical integer string in minor currency units",
              currency: "Supported ISO 4217 currency code",
              example: {
                __type: "MajikMoney",
                amount: "10000",
                currency: "PHP",
              },
              exampleMeaning: "PHP 100.00 is represented as 10000 minor units.",
            },
            requestTemplates: createFormulaRequestTemplates(formula),
          },
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
