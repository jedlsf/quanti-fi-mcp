import type { QuantiFiMcpErrorCode } from "./error-codes.js";

/** Non-sensitive scalar metadata attached to a public integration error. Never include financial payloads, credentials, or request headers. */
export type ErrorDetails = Readonly<Record<string, string | number | boolean | null>>;

/** Fields used to construct a stable, transport-safe integration error. */
export interface QuantiFiMcpErrorInput {
  /** Stable public error identifier. */
  readonly code: QuantiFiMcpErrorCode;
  /** Safe error message suitable for returning to an MCP client. */
  readonly message: string;
  /** Optional scalar metadata that does not expose request or financial data. */
  readonly details?: ErrorDetails;
  /** Original internal cause retained for local diagnostics; never serialized to clients. */
  readonly cause?: unknown;
}

/**
 * Typed error boundary for the MCP integration.
 * Details must never contain raw financial payloads, credentials or request headers.
 */
export class QuantiFiMcpError extends Error {
  /** Stable code used by callers to handle the failure. */
  public readonly code: QuantiFiMcpErrorCode;
  /** Optional safe metadata associated with the error. */
  public readonly details: ErrorDetails | undefined;

  /**
   * Creates a typed integration error.
   * @param input Safe error code, message, optional metadata, and internal cause.
   */
  public constructor(input: QuantiFiMcpErrorInput) {
    super(input.message, input.cause === undefined ? undefined : { cause: input.cause });
    this.name = "QuantiFiMcpError";
    this.code = input.code;
    this.details = input.details;
  }
}
