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

const implementationStatusSchema = z.enum([
  "planned",
  "in-progress",
  "implemented",
  "deferred",
]);

const validationStatusSchema = z.enum([
  "pending",
  "validated",
  "not-applicable",
]);

const compatibilitySchema = z.enum([
  "direct",
  "partial",
  "adapter-required",
  "unsupported",
]);

/**
 * Register QuantiFi catalogue discovery tools.
 * @param server MCP server that receives the tool registrations.
 * @param catalog Application service used to answer discovery requests.
 * @returns Nothing; the supplied server is updated with the tool registrations.
 */
export function registerCatalogTools(server: McpServer, catalog: CatalogService): void {
  server.registerTool(
    "quanti_fi_get_info",
    {
      description: "Inspect the running QuantiFi MCP integration before relying on it. Returns the installed SDK and catalogue versions, total and implemented formula counts, validation counts, and the distinction between discoverable operations and operations actually present in the static execution allowlist. Use this to check server compatibility and real execution coverage; use quanti_fi_list_domains or quanti_fi_list_formulas to inspect the catalogue itself.",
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
      description: "Browse the complete QuantiFi domain taxonomy, including financial domains, mathematical foundations, shared infrastructure, and cross-cutting capabilities. Use this first when choosing a domain; each domain reports total, implemented, in-progress, planned, deferred, and validated formula counts. This is a domain overview, not a formula listing: use quanti_fi_list_formulas to enumerate its formula IDs or quanti_fi_search_formulas to find a concept by text.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        includeFoundations: z.boolean().default(true)
          .describe("Include mathematical and shared-foundation domains; true by default for complete SDK coverage."),
        includeTaxCapability: z.boolean().default(true)
          .describe("Include cross-cutting capabilities such as Tax; true by default."),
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
    "quanti_fi_list_formulas",
    {
      description: "Enumerate QuantiFi formula descriptors without requiring a search phrase. Use this to browse every formula in one domain or page through the complete catalogue, including planned, in-progress, implemented, and deferred entries. Filters are exact and optional; omitting implementationStatus returns all states. Results are metadata only and do not imply that an operation is callable. Use quanti_fi_describe_formula for the complete parameter contract, then quanti_fi_calculate for one approved operation or quanti_fi_calculate_batch for independent calculations.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        domainId: z.string().trim().min(1).max(64).optional()
          .describe("Exact domain ID from quanti_fi_list_domains, for example accounting, pricing, or statistics."),
        implementationStatus: implementationStatusSchema.optional()
          .describe("Exact SDK implementation state. Omit to include every state."),
        validationStatus: validationStatusSchema.optional()
          .describe("Exact independent-validation state; implementation does not imply validation."),
        mcpCompatibility: compatibilitySchema.optional()
          .describe("Filter by the descriptor's aggregate MCP wire-compatibility assessment."),
        offset: z.number().int().min(0).max(100_000).default(0)
          .describe("Zero-based offset into the filtered catalogue; use the returned total and hasMore fields to page."),
        limit: z.number().int().min(1).max(100).default(25)
          .describe("Page size from 1 to 100 descriptors; defaults to 25."),
      }).strict(),
    },
    async (input) => {
      try {
        return successResult({ ...catalog.listFormulas(input) });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "quanti_fi_search_formulas",
    {
      description: "Find QuantiFi formulas by ID, name, description, domain, public SDK member, or source reference. Use this when you know the business or mathematical concept but not its stable formula ID. Search defaults to implemented formulas; pass implementationStatus to search planned, in-progress, or deferred metadata. Exact phrase matching is attempted first, then a no-hit multi-word query is retried term by term. For exhaustive domain browsing use quanti_fi_list_formulas instead; search results do not prove an operation is executable.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        query: z.string().trim().min(1).max(200)
          .describe("Concept, formula name, formula ID, SDK operation name, or source identifier to search for."),
        domainId: z.string().trim().min(1).max(64).optional()
          .describe("Optional exact domain ID from quanti_fi_list_domains."),
        implementationStatus: implementationStatusSchema.optional()
          .describe("Exact implementation state to search; defaults to implemented."),
        validationStatus: validationStatusSchema.optional()
          .describe("Optional exact independent-validation state."),
        mcpCompatibility: compatibilitySchema.optional()
          .describe("Optional aggregate MCP wire-compatibility filter."),
      }).strict(),
    },
    async (input) => {
      try {
        const results = catalog.searchFormulas({
          query: input.query,
          ...(input.domainId === undefined ? {} : { domainId: input.domainId }),
          ...(input.implementationStatus === undefined ? {} : { implementationStatus: input.implementationStatus }),
          ...(input.validationStatus === undefined ? {} : { validationStatus: input.validationStatus }),
          ...(input.mcpCompatibility === undefined ? {} : { mcpCompatibility: input.mcpCompatibility }),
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
      description: "Inspect one exact QuantiFi formula ID and its canonical SDK contract. Returns the owning domain, implementation and validation states, source references, operation IDs, public API bindings, ordered parameters, recursive wire types, compatibility limits, and—when implemented—copyable candidate request templates. This describes metadata and never executes the formula. A planned or deferred descriptor is still inspectable but is not callable; for execution use quanti_fi_calculate only after confirming that the selected operation is in the MCP static allowlist.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        formulaId: z.string().trim().min(1).max(128)
          .describe("Exact stable formula ID copied from quanti_fi_list_formulas or quanti_fi_search_formulas; do not abbreviate it."),
      }).strict(),
    },
    async (input) => {
      try {
        const formula = catalog.describeFormula(input.formulaId);
        const isImplemented = formula.implementationStatus === "implemented";
        return successResult({
          formula,
          calculationGuide: {
            executionStatus: isImplemented
              ? "implemented; execution still requires a registered static executor and an allowed validation policy"
              : "metadata only; this SDK formula is not marked implemented",
            instructions: [
              "Copy formulaId and operationId exactly from the descriptor or request template.",
              "The inputs object is keyed by the SDK operation parameter names, not by nested object property names.",
              "When the operation has one object parameter named input, place that object under inputs.input.",
              "Replace every illustrative value with caller-supplied values before calculating.",
              "A compatible catalogue descriptor is not proof that the MCP generated an executor; quanti_fi_calculate is the final execution check.",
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
            requestTemplates: isImplemented ? createFormulaRequestTemplates(formula) : [],
          },
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
