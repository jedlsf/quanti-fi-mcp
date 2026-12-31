import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import type { CalculationService } from "../../application/execution/calculation-service.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import {
  batchCalculationOutputSchema,
  singleCalculationOutputSchema,
} from "./output-schemas.js";

const MAX_BATCH_CALCULATIONS = 5;

const calculationInputSchema = z.object({
  formulaId: z.string().trim().min(1).max(128)
    .describe("Exact stable formula ID from the QuantiFi catalogue."),
  operationId: z.string().trim().min(1).max(256).optional()
    .describe("Exact operation ID from quanti_fi_describe_formula. Omit only when the formula has one executable operation."),
  inputs: z.record(z.string(), z.unknown())
    .describe("Plain JSON object keyed by the SDK operation's exact parameter names. Use decimal strings and the documented MajikMoney wire object."),
}).strict();

const toolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/** Convert a safe JSON result to MCP text and structured tool content. */
function successResult(value: Record<string, unknown>) {
  const serialized = JSON.stringify(value);
  return {
    content: [{ type: "text" as const, text: serialized ?? "{}" }],
    structuredContent: value,
  };
}

/** Return only controlled messages at the public tool boundary. */
function publicError(error: unknown): { readonly code: string; readonly message: string } {
  if (error instanceof QuantiFiMcpError) {
    return { code: error.code, message: error.message };
  }
  return {
    code: "DEPENDENCY_ERROR",
    message: "The calculation request could not be completed.",
  };
}

/**
 * Register single and bounded batch calculation tools.
 * @param server MCP server that receives the tool registrations.
 * @param calculation Application service that validates and executes registered SDK operations.
 */
export function registerCalculationTools(
  server: McpServer,
  calculation: CalculationService,
): void {
  server.registerTool(
    "quanti_fi_calculate",
    {
      title: "Calculate one QuantiFi formula",
      description: "Execute exactly one implemented QuantiFi SDK formula operation through the generated static allowlist. Use this for a single calculation; for several independent requests in one call, use quanti_fi_calculate_batch. First call quanti_fi_describe_formula and copy the exact formulaId, operationId, and parameter names. operationId is a separate identifier and may be omitted only when the formula has one executable operation. Put object parameters under their declared parameter name (for example inputs.input), not at the top level. Decimal and BigInt values must use lossless strings; MajikMoney uses { __type: \"MajikMoney\", amount: \"<minor-unit-integer-string>\", currency: \"<ISO-4217>\" }. One calculation runs in a fresh bounded worker process; inputs, output, execution time, and concurrency are limited. Pending independent validation is disclosed and may be blocked by policy.",
      inputSchema: calculationInputSchema,
      outputSchema: singleCalculationOutputSchema,
      annotations: toolAnnotations,
    },
    async (input) => {
      try {
        const result = await calculation.calculate({
          formulaId: input.formulaId,
          ...(input.operationId === undefined ? {} : { operationId: input.operationId }),
          inputs: input.inputs,
        });
        return successResult({ ...result });
      } catch (error) {
        const details = publicError(error);
        return {
          isError: true,
          content: [{ type: "text" as const, text: details.message }],
        };
      }
    },
  );

  server.registerTool(
    "quanti_fi_calculate_batch",
    {
      title: "Batch independent QuantiFi calculations",
      description: "Execute up to five independent QuantiFi SDK formula operations in one bounded request. Use this instead of repeating quanti_fi_calculate when the calculations do not depend on one another. Each item has the same formulaId, optional exact operationId, and parameter-keyed inputs contract as quanti_fi_calculate. Items run sequentially in input order to respect the server's worker and concurrency budgets; a failed item is reported individually and does not prevent later items from running. Results preserve each item's index, success or error, and validation notice. This is not a transaction, dependency graph, shared-state session, or vectorized SDK operation. Use quanti_fi_calculate for a single formula and quanti_fi_describe_formula to confirm every operation contract before batching.",
      inputSchema: z.object({
        calculations: z.array(calculationInputSchema).min(1).max(MAX_BATCH_CALCULATIONS)
          .describe("One to five independent calculation requests. Each item must use exact SDK operation IDs and parameter names. Dependent calculations must be submitted separately."),
      }).strict(),
      outputSchema: batchCalculationOutputSchema,
      annotations: toolAnnotations,
    },
    async (input) => {
      const results: Array<
        | { readonly index: number; readonly ok: true; readonly result: Awaited<ReturnType<CalculationService["calculate"]>> }
        | { readonly index: number; readonly ok: false; readonly error: { readonly code: string; readonly message: string } }
      > = [];

      for (let index = 0; index < input.calculations.length; index += 1) {
        const request = input.calculations[index];
        if (request === undefined) continue;
        try {
          const result = await calculation.calculate({
            formulaId: request.formulaId,
            ...(request.operationId === undefined ? {} : { operationId: request.operationId }),
            inputs: request.inputs,
          });
          results.push({ index, ok: true, result });
        } catch (error) {
          results.push({ index, ok: false, error: publicError(error) });
        }
      }

      const succeeded = results.filter((item) => item.ok).length;
      const failed = results.length - succeeded;
      const payload = {
        count: results.length,
        succeeded,
        failed,
        results,
      };
      const response = successResult(payload);
      return failed === results.length
        ? { ...response, isError: true }
        : response;
    },
  );
}
