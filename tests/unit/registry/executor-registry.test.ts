import { describe, expect, it } from "vitest";
import {
  createFormulaExecutorRegistry,
  createRegisteredFormulaExecutor,
} from "../../../src/registry/executor-registry.js";

const publicApi = {
  importPath: "@thezelijah/quanti-fi/basic-finance",
  exportName: "BasicFinance",
  memberName: "cagr",
  memberKind: "static-method" as const,
};

describe("static formula executor registry", () => {
  it("looks up only explicitly registered formula IDs", async () => {
    const executor = createRegisteredFormulaExecutor({
      formulaId: "BF.CAGR",
      publicApi,
      inputParameterNames: ["value"],
      parseInput: (value: unknown): { readonly value: string } => {
        if (typeof value !== "object" || value === null || !("value" in value)
          || typeof value.value !== "string") {
          throw new Error("Invalid test input.");
        }
        return { value: value.value };
      },
      execute: (input: { readonly value: string }) => input.value.toUpperCase(),
    });
    const registry = createFormulaExecutorRegistry([executor]);

    expect(registry.get("BF.CAGR")).toBe(executor);
    expect(registry.has("BF.CAGR")).toBe(true);
    expect(registry.get("BF.UNKNOWN")).toBeUndefined();
    expect(registry.listFormulaIds()).toEqual(["BF.CAGR"]);
    await expect(registry.get("BF.CAGR")?.execute({ value: "ready" })).resolves.toBe("READY");
  });

  it("supports multiple exact operation IDs under one formula ID", () => {
    const first = createRegisteredFormulaExecutor({
      formulaId: "BF.ROUNDING",
      operationId: "BF.ROUNDING.FLOOR",
      publicApi: { ...publicApi, memberName: "floor" },
      inputParameterNames: ["value"],
      parseInput: (value: unknown) => value,
      execute: (value: unknown) => value,
    });
    const second = createRegisteredFormulaExecutor({
      formulaId: "BF.ROUNDING",
      operationId: "BF.ROUNDING.CEILING",
      publicApi: { ...publicApi, memberName: "ceil" },
      inputParameterNames: ["value"],
      parseInput: (value: unknown) => value,
      execute: (value: unknown) => value,
    });
    const registry = createFormulaExecutorRegistry([first, second]);

    expect(registry.get("BF.ROUNDING")).toBeUndefined();
    expect(registry.get("BF.ROUNDING", "BF.ROUNDING.FLOOR")).toBe(first);
    expect(registry.get("BF.ROUNDING", "BF.ROUNDING.CEILING")).toBe(second);
    expect(registry.listFormulaIds()).toEqual(["BF.ROUNDING"]);
    expect(registry.listOperations("BF.ROUNDING")).toEqual([first, second]);
  });

  it("starts empty and does not infer executors from formula descriptors", () => {
    const registry = createFormulaExecutorRegistry([]);
    expect(registry.listFormulaIds()).toEqual([]);
    expect(registry.has("BF.CAGR")).toBe(false);
  });

  it("rejects duplicate formula IDs", () => {
    const create = () => createRegisteredFormulaExecutor({
      formulaId: "BF.CAGR",
      publicApi,
      inputParameterNames: ["value"],
      parseInput: (value: unknown) => value,
      execute: (value: unknown) => value,
    });
    expect(() => createFormulaExecutorRegistry([create(), create()])).toThrow();
  });

  it("rejects blank and oversized formula IDs", () => {
    expect(() => createRegisteredFormulaExecutor({
      formulaId: " ",
      publicApi,
      inputParameterNames: ["value"],
      parseInput: (value: unknown) => value,
      execute: (value: unknown) => value,
    })).toThrow();
    expect(() => createRegisteredFormulaExecutor({
      formulaId: "A".repeat(129),
      publicApi,
      inputParameterNames: ["value"],
      parseInput: (value: unknown) => value,
      execute: (value: unknown) => value,
    })).toThrow();
  });

  it("requires a rationale when allowing pending validation", () => {
    expect(() => createRegisteredFormulaExecutor({
      formulaId: "BF.CAGR",
      publicApi,
      inputParameterNames: ["value"],
      validationPolicy: "allow-pending",
      parseInput: (value: unknown) => value,
      execute: (value: unknown) => value,
    })).toThrow();
  });
});
