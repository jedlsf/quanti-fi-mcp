import { BasicFinance } from "@thezelijah/quanti-fi/basic-finance";
import { describe, expect, it } from "vitest";
import { createQuantiFiCatalogAdapter } from "../../../../src/adapters/quanti-fi/catalog.js";
import { createDefaultFormulaExecutorRegistry } from "../../../../src/application/execution/default-executors.js";
import { createCalculationService } from "../../../../src/application/execution/calculation-service.js";
import { createFormulaExecutorRegistry, createRegisteredFormulaExecutor } from "../../../../src/registry/executor-registry.js";

function createService() {
  return createCalculationService(
    createQuantiFiCatalogAdapter(),
    createDefaultFormulaExecutorRegistry(),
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

  it("keeps unregistered formulas discovery-only", async () => {
    await expect(createService().calculate({
      formulaId: "TVM.NPV.PERIODIC",
      inputs: {},
    })).rejects.toMatchObject({ code: "FORMULA_NOT_EXECUTABLE" });
  });

  it("requires an explicit pending-validation opt-in for each registered formula", async () => {
    const executor = createRegisteredFormulaExecutor({
      formulaId: "BF.CAGR",
      publicApi: {
        importPath: "@thezelijah/quanti-fi/basic-finance",
        exportName: "BasicFinance",
        memberName: "cagr",
        memberKind: "static-method",
      },
      inputParameterNames: ["beginningValue", "endingValue", "periods"],
      parseInput: (value: unknown) => value,
      execute: () => "not executed",
    });
    const strictService = createCalculationService(
      createQuantiFiCatalogAdapter(),
      createFormulaExecutorRegistry([executor]),
    );

    await expect(strictService.calculate({
      formulaId: "BF.CAGR",
      inputs: { beginningValue: "100", endingValue: "150", periods: "3" },
    })).rejects.toMatchObject({ code: "FORMULA_NOT_VALIDATED" });
  });
});
