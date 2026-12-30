import { describe, expect, it } from "vitest";
import { writeHttpRequestLog } from "../../../src/observability/structured-log.js";

describe("writeHttpRequestLog", () => {
  it("writes an allowlisted structured record without request payloads", () => {
    const lines: string[] = [];

    writeHttpRequestLog({
      requestId: "request-123",
      method: "POST",
      route: "mcp",
      statusCode: 200,
      durationMs: 12.6,
    }, "info", (line) => lines.push(line));

    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? "{}") as unknown).toEqual({
      severity: "INFO",
      message: "http_request",
      service: "quanti-fi",
      requestId: "request-123",
      method: "POST",
      route: "mcp",
      statusCode: 200,
      durationMs: 13,
    });
  });

  it("maps client and server failures to Cloud Logging warning and error severities", () => {
    const lines: string[] = [];
    const common = {
      requestId: "request-456",
      method: "POST",
      route: "mcp" as const,
      durationMs: 5,
    };

    writeHttpRequestLog({ ...common, statusCode: 429 }, "info", (line) => lines.push(line));
    writeHttpRequestLog({ ...common, statusCode: 503 }, "info", (line) => lines.push(line));

    expect(lines.map((line) => (JSON.parse(line) as { severity: string }).severity))
      .toEqual(["WARNING", "ERROR"]);
  });

  it("honors the configured minimum log level", () => {
    const lines: string[] = [];

    writeHttpRequestLog({
      requestId: "request-789",
      method: "GET",
      route: "other",
      statusCode: 200,
      durationMs: 1,
    }, "warn", (line) => lines.push(line));

    expect(lines).toHaveLength(0);
  });
});
