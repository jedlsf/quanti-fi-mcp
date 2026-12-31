import { MajikMoney } from "@thezelijah/majik-money";
import { BasicFinance } from "@thezelijah/quanti-fi/basic-finance";
import { Pricing } from "@thezelijah/quanti-fi/pricing";
import { describe, expect, it } from "vitest";
import { serializeMcpResult } from "../../../../src/adapters/serialization/index.js";
import { createQuantiFiCatalogAdapter } from "../../../../src/adapters/quanti-fi/catalog.js";
import { createDefaultFormulaExecutorRegistry } from "../../../../src/application/execution/default-executors.js";
import {
  createCalculationService,
} from "../../../../src/application/execution/calculation-service.js";
import {
  createCalculationExecutionGate,
  type CalculationExecutionGate,
} from "../../../../src/application/execution/execution-gate.js";
import type { CalculationRunner } from "../../../../src/application/execution/calculation-runner.js";
import type { JsonValue } from "../../../../src/core/types/json.js";
import { createFormulaExecutorRegistry, createRegisteredFormulaExecutor } from "../../../../src/registry/executor-registry.js";

function createService(
  runner?: CalculationRunner,
  executionGate: CalculationExecutionGate = createCalculationExecutionGate(),
) {
  const registry = createDefaultFormulaExecutorRegistry();
  const localRunner: CalculationRunner = runner ?? {
    execute: async (formulaId, inputs, operationId): Promise<JsonValue> => {
      const executor = registry.get(formulaId, operationId);
      if (executor === undefined) {
        throw new Error("Test runner received an unregistered formula.");
      }
      return serializeMcpResult(await executor.execute(inputs));
    },
  };

  return createCalculationService(
    createQuantiFiCatalogAdapter(),
    registry,
    localRunner,
    executionGate,
  );
}

describe("calculation service direct QuantiFi parity", () => {
  it("matches the public BasicFinance.cagr result and discloses pending validation", async () => {
    const result = await createService().calculate({
      formulaId: "BF.CAGR",
      inputs: { beginningValue: "100", endingValue: "150", periods: "3" },
    });

    expect(result.result).toBe(BasicFinance.cagr("100", "150", "3").toString());
    expect(result.validationStatus).toBe("pending");
    expect(result.validationNotice).toContain("independent validation is still pending");
  });

  it("executes the target gross-margin operation with nested MajikMoney wire input", async () => {
    const catalog = createQuantiFiCatalogAdapter();
    const formulaId = "PRICING.TARGET_GROSS_MARGIN";
    const formula = catalog.getFormulaDescriptor(formulaId);
    const operation = formula?.operations.find((candidate) => (
      candidate.publicApi.memberName === "targetGrossMarginPrice"
    ));
    expect(operation?.operationId).toBe("PRICING.TARGET_GROSS_MARGIN.targetGrossMarginPrice");
    if (operation === undefined) return;

    const result = await createService().calculate({
      formulaId,
      operationId: operation.operationId,
      inputs: {
        input: {
          unitCost: {
            __type: "MajikMoney",
            amount: "10000",
            currency: "PHP",
          },
          targetGrossMargin: "0.8",
        },
      },
    });

    const expected = serializeMcpResult(Pricing.targetGrossMarginPrice({
      unitCost: MajikMoney.fromMinor("10000", "PHP"),
      targetGrossMargin: "0.8",
    }));
    expect(result.result).toEqual(expected);
  });

  it("suggests the complete target-margin formula ID for a truncated request", async () => {
    await expect(createService().calculate({
      formulaId: "PRICING.TARGET_GROSS",
      inputs: {},
    })).rejects.toMatchObject({
      code: "FORMULA_NOT_FOUND",
      message: expect.stringContaining("PRICING.TARGET_GROSS_MARGIN"),
    });
  });

  it("returns the exact registered operation ID when a formula ID is incorrectly reused as operationId", async () => {
    const formulaId = "PRICING.TARGET_GROSS_MARGIN";
    const catalog = createQuantiFiCatalogAdapter();
    const operation = catalog.getFormulaDescriptor(formulaId)?.operations[0];
    expect(operation?.operationId).toBe("PRICING.TARGET_GROSS_MARGIN.targetGrossMarginPrice");

    await expect(createService().calculate({
      formulaId,
      operationId: formulaId,
      inputs: {},
    })).rejects.toMatchObject({
      code: "FORMULA_NOT_EXECUTABLE",
      message: expect.stringContaining("PRICING.TARGET_GROSS_MARGIN.targetGrossMarginPrice"),
    });
  });

  it("matches the public BasicFinance.percentageChange result", async () => {
    const result = await createService().calculate({
      formulaId: "BF.PERCENTAGE_CHANGE",
      inputs: { previous: "80", current: "100" },
    });

    expect(result.result).toBe(BasicFinance.percentageChange("80", "100").toString());
  });

  it("matches the public BasicFinance.ratio result", async () => {
    const result = await createService().calculate({
      formulaId: "BF.RATIO",
      inputs: { numerator: "7", denominator: "3" },
    });

    expect(result.result).toBe(BasicFinance.ratio("7", "3").toString());
  });

  it("matches the public BasicFinance.discountFactor result", async () => {
    const result = await createService().calculate({
      formulaId: "BF.DISCOUNT_FACTOR",
      inputs: { ratePerPeriod: "0.05", periods: "4" },
    });

    expect(result.result).toBe(BasicFinance.discountFactor("0.05", "4").toString());
  });

  it("rejects unknown fields instead of ignoring caller input", async () => {
    await expect(createService().calculate({
      formulaId: "BF.CAGR",
      inputs: {
        beginningValue: "100",
        endingValue: "150",
        periods: "3",
        method: "caller-controlled",
      },
    })).rejects.toMatchObject({ code: "INVALID_ARGUMENT" });
  });

  it("rejects numeric values rather than accepting lossy JSON numbers", async () => {
    await expect(createService().calculate({
      formulaId: "BF.CAGR",
      inputs: { beginningValue: 100, endingValue: "150", periods: "3" },
    })).rejects.toMatchObject({ code: "INVALID_ARGUMENT" });
  });

  it("registers the original BasicFinance operations through the generated SDK catalogue", () => {
    const registry = createDefaultFormulaExecutorRegistry();

    for (const formulaId of [
      "BF.CAGR",
      "BF.PERCENTAGE_CHANGE",
      "BF.RATIO",
      "BF.DISCOUNT_FACTOR",
    ]) {
      expect(registry.listOperations(formulaId)).toHaveLength(1);
    }

    expect(registry.listOperations().length).toBeGreaterThan(4);
    expect(registry.listFormulaIds().length).toBeGreaterThan(0);
  });

  it("requires operationId when a formula has multiple registered operations", async () => {
    const registry = createDefaultFormulaExecutorRegistry();
    const groupedFormula = registry.listFormulaIds().find((formulaId) => (
      registry.listOperations(formulaId).length > 1
    ));
    if (groupedFormula === undefined) return;

    await expect(createService().calculate({
      formulaId: groupedFormula,
      inputs: {},
    })).rejects.toMatchObject({
      code: "FORMULA_NOT_EXECUTABLE",
      message: "This formula maps to multiple executable SDK operations. Supply operationId from the formula descriptor.",
    });
  });

  it("rejects formula IDs that do not exist in the upstream catalogue", async () => {
    await expect(createService().calculate({
      formulaId: "UNKNOWN.NOT_A_QUANTIFI_FORMULA",
      inputs: {},
    })).rejects.toMatchObject({ code: "FORMULA_NOT_FOUND" });
  });

  it("rejects normalized input envelopes above the byte budget before execution", async () => {
    const runner: CalculationRunner = {
      execute: async () => "must not execute",
    };
    await expect(createService(runner).calculate({
      formulaId: "BF.CAGR",
      inputs: {
        beginningValue: "100",
        endingValue: "150",
        periods: "3",
        note: "x".repeat(16_384),
      },
    })).rejects.toMatchObject({ code: "RESOURCE_LIMIT_EXCEEDED" });
  });

  it("rejects serialized outputs above the aggregate output budget", async () => {
    const runner: CalculationRunner = {
      execute: async () => ({
        first: "x".repeat(65_536),
        second: "y".repeat(65_536),
      }),
    };
    await expect(createService(runner).calculate({
      formulaId: "BF.CAGR",
      inputs: { beginningValue: "100", endingValue: "150", periods: "3" },
    })).rejects.toMatchObject({ code: "RESOURCE_LIMIT_EXCEEDED" });
  });

  it("shares the concurrency cap across separate service instances", async () => {
    const gate = createCalculationExecutionGate(4);
    const releases: Array<(value: JsonValue) => void> = [];
    const runner: CalculationRunner = {
      execute: async () => new Promise<JsonValue>((resolve) => releases.push(resolve)),
    };
    const firstService = createService(runner, gate);
    const secondService = createService(runner, gate);
    const input = {
      formulaId: "BF.CAGR",
      inputs: { beginningValue: "100", endingValue: "150", periods: "3" },
    };

    const active = [
      firstService.calculate(input),
      secondService.calculate(input),
      firstService.calculate(input),
      secondService.calculate(input),
    ];

    expect(releases).toHaveLength(4);
    await expect(firstService.calculate(input)).rejects.toMatchObject({
      code: "RESOURCE_LIMIT_EXCEEDED",
    });

    for (const release of releases) release("1");
    await expect(Promise.all(active)).resolves.toHaveLength(4);
  });

  it("requires an explicit pending-validation opt-in for each registered operation", async () => {
    const catalog = createQuantiFiCatalogAdapter();
    const descriptor = catalog.getFormulaDescriptor("BF.CAGR");
    const operation = descriptor?.operations.find((candidate) => (
      candidate.publicApi.memberName === "cagr" &&
      candidate.publicApi.memberKind === "static-method"
    ));
    expect(operation).toBeDefined();
    if (operation === undefined) return;

    const executor = createRegisteredFormulaExecutor({
      formulaId: "BF.CAGR",
      operationId: operation.operationId,
      operationName: operation.name,
      publicApi: {
        importPath: operation.publicApi.importPath,
        exportName: operation.publicApi.exportName,
        memberName: operation.publicApi.memberName,
        memberKind: "static-method",
      },
      inputParameterNames: operation.parameters.map((parameter) => parameter.name),
      parseInput: (value: unknown) => value,
      execute: () => "not executed",
    });
    const strictService = createCalculationService(
      catalog,
      createFormulaExecutorRegistry([executor]),
      { execute: async () => "must not execute" },
      createCalculationExecutionGate(),
    );

    await expect(strictService.calculate({
      formulaId: "BF.CAGR",
      operationId: operation.operationId,
      inputs: { beginningValue: "100", endingValue: "150", periods: "3" },
    })).rejects.toMatchObject({ code: "FORMULA_NOT_VALIDATED" });
  });
});
