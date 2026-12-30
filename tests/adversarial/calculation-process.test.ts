import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createCalculationProcessRunner } from "../../src/application/execution/calculation-runner.js";
import type { JsonObject } from "../../src/core/types/json.js";

const workerPath = fileURLToPath(
  new URL("../fixtures/execution-worker.mjs", import.meta.url),
);

describe("isolated calculation process boundary", () => {
  it("returns only a JSON result from a fresh child process", async () => {
    const runner = createCalculationProcessRunner({ workerPath, timeoutMs: 2_000 });

    await expect(runner.execute("TEST.ECHO", { amount: "123.45" } as JsonObject))
      .resolves.toEqual({ amount: "123.45" });
  });

  it("maps worker failures to stable codes without exposing worker details", async () => {
    const runner = createCalculationProcessRunner({ workerPath, timeoutMs: 2_000 });

    const error = await runner.execute("TEST.FAIL", {}).catch((caught: unknown) => caught);
    expect(error).toMatchObject({
      code: "DEPENDENCY_ERROR",
      message: "The isolated QuantiFi calculation could not be completed.",
    });
    expect(String(error)).not.toContain("sensitive");
  });

  it("rejects malformed IPC envelopes without forwarding diagnostic fields", async () => {
    const runner = createCalculationProcessRunner({ workerPath, timeoutMs: 2_000 });

    const error = await runner.execute("TEST.MALFORMED", {}).catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: "DEPENDENCY_ERROR" });
    expect(String(error)).not.toContain("sensitive worker detail");
  });

  it("terminates a synchronous runaway worker at the hard deadline", async () => {
    const runner = createCalculationProcessRunner({ workerPath, timeoutMs: 500 });

    await expect(runner.execute("TEST.HANG", {})).rejects.toMatchObject({
      code: "RESOURCE_LIMIT_EXCEEDED",
      message: "The calculation exceeded its hard execution deadline.",
    });
  });

  it("rejects results that exceed the bounded IPC output size", async () => {
    const runner = createCalculationProcessRunner({
      workerPath,
      timeoutMs: 2_000,
      maximumOutputBytes: 1_024,
    });

    await expect(runner.execute("TEST.LARGE", {})).rejects.toMatchObject({
      code: "RESOURCE_LIMIT_EXCEEDED",
      message: "The calculation result exceeded the IPC output limit.",
    });
  });

  it("settles promptly when the child process cannot be started", async () => {
    const runner = createCalculationProcessRunner({
      workerPath: workerPath + ".missing",
      timeoutMs: 2_000,
    });

    await expect(runner.execute("TEST.ECHO", {})).rejects.toMatchObject({
      code: "DEPENDENCY_ERROR",
      message: "The isolated QuantiFi calculation could not be completed.",
    });
  });
});
