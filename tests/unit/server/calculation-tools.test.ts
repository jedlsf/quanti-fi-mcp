import { McpServer } from "@modelcontextprotocol/server";
import { describe, expect, it, vi } from "vitest";
import type { CalculateFormulaInput, CalculationService } from "../../../src/application/execution/calculation-service.js";
import { QuantiFiMcpError } from "../../../src/core/errors/quanti-fi-mcp-error.js";
import { registerCalculationTools } from "../../../src/server/tools/calculation-tools.js";

function createResult(formulaId: string) {
  return {
    formulaId,
    formulaName: formulaId,
    operationId: formulaId + ".calculate",
    operationName: "calculate",
    validationStatus: "validated" as const,
    result: "42",
  };
}

describe("registerCalculationTools", () => {
  it("registers single and bounded batch calculation tools with titles and response schemas", () => {
    const server = new McpServer({ name: "test-quanti-fi", version: "0.0.0" });
    const registration = vi.spyOn(server, "registerTool");
    const calculation: CalculationService = {
      calculate: async (input) => createResult(input.formulaId),
    };

    registerCalculationTools(server, calculation);

    expect(registration.mock.calls.map((call) => call[0])).toEqual([
      "quanti_fi_calculate",
      "quanti_fi_calculate_batch",
    ]);

    const definitions = registration.mock.calls as unknown as Array<readonly [
      string,
      {
        readonly title?: string;
        readonly outputSchema?: unknown;
        readonly annotations?: {
          readonly readOnlyHint?: boolean;
          readonly destructiveHint?: boolean;
          readonly idempotentHint?: boolean;
          readonly openWorldHint?: boolean;
        };
      },
      unknown,
    ]>;

    for (const [, definition] of definitions) {
      expect(definition.title).toEqual(expect.any(String));
      expect((definition.title ?? "").length).toBeGreaterThan(5);
      expect(definition.outputSchema).toBeDefined();
      expect(definition.annotations).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    }
  });

  it("runs batch items sequentially and continues after an individual failure", async () => {
    const server = new McpServer({ name: "test-quanti-fi", version: "0.0.0" });
    const registration = vi.spyOn(server, "registerTool");
    const calls: string[] = [];
    const calculation: CalculationService = {
      calculate: async (input: CalculateFormulaInput) => {
        calls.push(input.formulaId);
        if (input.formulaId === "BF.FAIL") {
          throw new QuantiFiMcpError({
            code: "FORMULA_NOT_EXECUTABLE",
            message: "This formula has no approved executor.",
          });
        }
        return createResult(input.formulaId);
      },
    };

    registerCalculationTools(server, calculation);

    type BatchInput = {
      readonly calculations: readonly {
        readonly formulaId: string;
        readonly operationId?: string;
        readonly inputs: Record<string, unknown>;
      }[];
    };
    type ToolHandler = (input: BatchInput) => Promise<{
      readonly structuredContent?: {
        readonly count: number;
        readonly succeeded: number;
        readonly failed: number;
        readonly results: readonly {
          readonly index: number;
          readonly ok: boolean;
          readonly error?: { readonly code: string };
        }[];
      };
    }>;

    const callsByName = registration.mock.calls as unknown as Array<
      readonly [string, unknown, ToolHandler]
    >;
    const batchHandler = callsByName.find((call) => call[0] === "quanti_fi_calculate_batch")?.[2];
    expect(batchHandler).toBeDefined();
    if (batchHandler === undefined) return;

    const response = await batchHandler({
      calculations: [
        { formulaId: "BF.ONE", inputs: {} },
        { formulaId: "BF.FAIL", inputs: {} },
        { formulaId: "BF.THREE", inputs: {} },
      ],
    });

    expect(calls).toEqual(["BF.ONE", "BF.FAIL", "BF.THREE"]);
    expect(response.structuredContent).toMatchObject({
      count: 3,
      succeeded: 2,
      failed: 1,
      results: [
        { index: 0, ok: true },
        { index: 1, ok: false, error: { code: "FORMULA_NOT_EXECUTABLE" } },
        { index: 2, ok: true },
      ],
    });
  });
});
