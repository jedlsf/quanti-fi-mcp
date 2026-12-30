import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import type { CalculationService } from "../../application/execution/calculation-service.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";

/**
 * Register the statically routed QuantiFi calculation tool.
 * @param server MCP server that receives the tool registration.
 * @param calculation Application service that validates and executes supported formulas.
 * @returns Nothing; the supplied server is updated with the calculation tool.
 */
export function registerCalculationTools(
  server: McpServer,
  calculation: CalculationService,
): void {
  server.registerTool(
    "quanti_fi_calculate",
    {
      description: "Execute one explicitly registered QuantiFi formula by its exact stable ID. Only curated operations are callable; implemented but unregistered formulas remain discovery-only.",
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      inputSchema: z.object({
        formulaId: z.string().trim().min(1).max(128),
        inputs: z.record(z.string(), z.unknown()),
      }).strict(),
    },
    async (input) => {
      try {
        const result = await calculation.calculate({
          formulaId: input.formulaId,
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
