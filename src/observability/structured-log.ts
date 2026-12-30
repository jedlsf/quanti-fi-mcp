/** Safe, structured HTTP request telemetry for the remote MCP transport. */

export type LogLevel = "debug" | "info" | "warn" | "error";

/** Minimal HTTP request data suitable for operational logs. */
export interface HttpRequestLogEntry {
  /** Opaque server-generated identifier for correlating one HTTP request without exposing caller data. */
  readonly requestId: string;
  /** HTTP method received for the request. */
  readonly method: string;
  /** Coarse route classification; never the raw URL or query string. */
  readonly route: "mcp" | "other";
  /** HTTP response status sent to the client. */
  readonly statusCode: number;
  /** Elapsed request duration measured in milliseconds. */
  readonly durationMs: number;
}

type CloudLogSeverity = "INFO" | "WARNING" | "ERROR";

const minimumSeverity: Readonly<Record<LogLevel, number>> = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
});

/**
 * Writes one Cloud Logging-compatible JSON record without request or calculation data.
 * @param entry Allowlisted request metadata only.
 * @param minimumLevel Configured minimum severity.
 * @param writeLine Optional output sink, primarily for deterministic tests.
 */
export function writeHttpRequestLog(
  entry: HttpRequestLogEntry,
  minimumLevel: LogLevel = "info",
  writeLine: (line: string) => void = (line) => {
    process.stdout.write(line + "\n");
  },
): void {
  const severity: CloudLogSeverity = entry.statusCode >= 500
    ? "ERROR"
    : entry.statusCode >= 400
      ? "WARNING"
      : "INFO";
  const severityRank = severity === "ERROR" ? 40 : severity === "WARNING" ? 30 : 20;
  if (severityRank < minimumSeverity[minimumLevel]) return;

  writeLine(JSON.stringify({
    severity,
    message: "http_request",
    service: "quanti-fi",
    requestId: entry.requestId,
    method: entry.method,
    route: entry.route,
    statusCode: entry.statusCode,
    durationMs: Math.max(0, Math.round(entry.durationMs)),
  }));
}
