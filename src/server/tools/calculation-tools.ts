import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import type { CalculationService } from "../../application/execution/calculation-service.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";

/**
 * Register the QuantiFi calculation tool backed by a generated static operation allowlist.
 * @param server MCP server that receives the tool registration.
 * @param calculation Application service that validates and executes supported formulas.
 */
export function registerCalculationTools(
  server: McpServer,
  calculation: CalculationService,
): void {
  server.registerTool(
    "quanti_fi_calculate",
    {
      description: "Execute an implemented QuantiFi SDK formula operation by its exact stable formulaId. Use quanti_fi_describe_formula to inspect required parameter names and operationId. Supply operationId when a formula descriptor groups multiple SDK operations. Inputs use the lossless wire formats described by the catalogue (for example decimal strings and BigInt strings). Independent validation status is always disclosed.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        formulaId: z.string().trim().min(1).max(128),
        operationId: z.string().trim().min(1).max(256).optional(),
        inputs: z.record(z.string(), z.unknown()),
      }).strict(),
    },
    async (input) => {
      try {
        const result = await calculation.calculate({
          formulaId: input.formulaId,
          ...(input.operationId === undefined ? {} : { operationId: input.operationId }),
          inputs: input.inputs,
        });
        const serialized = JSON.stringify(result);
        return {
          content: [{ type: "text" as const, text: serialized ?? "{}" }],
          structuredContent: result,
        };
      } catch (error) {
        const message = error instanceof QuantiFiMcpError
          ? error.message
          : "The calculation request could not be completed.";
        return {
          isError: true,
          content: [{ type: "text" as const, text: message }],
        };
      }
    },
  );
}
