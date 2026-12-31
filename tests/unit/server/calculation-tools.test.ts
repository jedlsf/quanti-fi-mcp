import { McpServer } from "@modelcontextprotocol/server";
import { describe, expect, it, vi } from "vitest";
import type { CalculationService } from "../../../src/application/execution/calculation-service.js";
import { registerCalculationTools } from "../../../src/server/tools/calculation-tools.js";

describe("registerCalculationTools", () => {
  it("registers one calculation tool with a service-owned execution boundary", () => {
    const server = new McpServer({ name: "test-quanti-fi", version: "0.0.0" });
    const registration = vi.spyOn(server, "registerTool");
    const calculation: CalculationService = {
      calculate: async () => ({
        formulaId: "BF.CAGR",
        formulaName: "Compound Annual Growth Rate",
        operationId: "BF.CAGR",
        operationName: "cagr",
        validationStatus: "pending",
        validationNotice: "Independent validation is still pending.",
        result: "0.1447",
      }),
    };

    registerCalculationTools(server, calculation);

    expect(registration.mock.calls.map((call) => call[0])).toEqual(["quanti_fi_calculate"]);
  });
});
