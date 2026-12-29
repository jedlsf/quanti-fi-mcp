import type { QuantiFiMcpErrorCode } from "./error-codes.js";

export type ErrorDetails = Readonly<Record<string, string | number | boolean | null>>;

export interface QuantiFiMcpErrorInput {
  readonly code: QuantiFiMcpErrorCode;
  readonly message: string;
  readonly details?: ErrorDetails;
  readonly cause?: unknown;
}

/**
 * Typed error boundary for the MCP integration.
 * Details must never contain raw financial payloads, credentials or request headers.
 */
export class QuantiFiMcpError extends Error {
  public readonly code: QuantiFiMcpErrorCode;
  public readonly details: ErrorDetails | undefined;

  public constructor(input: QuantiFiMcpErrorInput) {
    super(input.message, input.cause === undefined ? undefined : { cause: input.cause });
    this.name = "QuantiFiMcpError";
    this.code = input.code;
    this.details = input.details;
  }
}
