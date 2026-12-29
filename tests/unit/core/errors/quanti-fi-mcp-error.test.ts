import { describe, expect, it } from "vitest";
import { QuantiFiMcpError } from "../../../../src/core/errors/quanti-fi-mcp-error.js";

describe("QuantiFiMcpError", () => {
  it("preserves a stable code and safe diagnostic details", () => {
    const error = new QuantiFiMcpError({
      code: "FORMULA_NOT_FOUND",
      message: "The requested formula is not available.",
      details: { formulaId: "BF.UNKNOWN", retryable: false },
    });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("QuantiFiMcpError");
    expect(error.code).toBe("FORMULA_NOT_FOUND");
    expect(error.details).toEqual({ formulaId: "BF.UNKNOWN", retryable: false });
  });

  it("preserves an upstream cause without leaking it in the public message", () => {
    const cause = new Error("private internal detail");
    const error = new QuantiFiMcpError({
      code: "DEPENDENCY_ERROR",
      message: "The calculation dependency could not complete the request.",
      cause,
    });
    expect(error.cause).toBe(cause);
    expect(error.code).toBe("DEPENDENCY_ERROR");
    expect(error.message).not.toContain("private internal detail");
  });

  it("allows errors without diagnostic details", () => {
    const error = new QuantiFiMcpError({
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    });
    expect(error.details).toBeUndefined();
  });
});
