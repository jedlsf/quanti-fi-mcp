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
      description: "Execute one implemented QuantiFi SDK formula operation. Copy formulaId exactly from the catalogue. operationId is a separate identifier, not the formulaId: copy the exact operationId from quanti_fi_describe_formula, or omit it when the formula has only one executable operation. The inputs object must use the SDK operation parameter names exactly; for a single parameter named input, nest its fields under inputs.input. Decimal values are strings. MajikMoney values use { __type: \"MajikMoney\", amount: \"<minor-unit-integer-string>\", currency: \"<ISO-4217>\" }; for example PHP 100.00 is { __type: \"MajikMoney\", amount: \"10000\", currency: \"PHP\" }. For target gross margin, use formulaId PRICING.TARGET_GROSS_MARGIN and parameter input with unitCost and targetGrossMargin. Use quanti_fi_describe_formula before calculating and copy its request template. Independent validation status is always disclosed.",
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
