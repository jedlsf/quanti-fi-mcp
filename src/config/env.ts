import { z } from "zod";

const endpointPathPattern = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(8_080),
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  MCP_TRANSPORT: z.enum(["http", "stdio"]).default("http"),
  MCP_ENDPOINT_PATH: z.string().regex(endpointPathPattern).default("/mcp"),
  MAX_REQUEST_BYTES: z.coerce.number().int().min(1_024).max(1_048_576).default(65_536),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1_000).max(3_600_000).default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).max(10_000).default(120),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

/** Validated immutable application configuration. */
export interface AppConfig {
  readonly nodeEnv: "development" | "test" | "production";
  readonly port: number;
  readonly host: string;
  readonly transport: "http" | "stdio";
  readonly endpointPath: string;
  readonly maxRequestBytes: number;
  readonly rateLimitWindowMs: number;
  readonly rateLimitMaxRequests: number;
  readonly logLevel: "debug" | "info" | "warn" | "error";
}

/**
 * Parse and validate application environment values.
 * @param environment Environment variables; defaults to process.env.
 * @returns Frozen application configuration.
 * @throws ZodError when a supplied value is invalid.
 */
export function parseConfig(environment: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = environmentSchema.parse(environment);
  return Object.freeze({
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    host: parsed.HOST,
    transport: parsed.MCP_TRANSPORT,
    endpointPath: parsed.MCP_ENDPOINT_PATH,
    maxRequestBytes: parsed.MAX_REQUEST_BYTES,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
    rateLimitMaxRequests: parsed.RATE_LIMIT_MAX_REQUESTS,
    logLevel: parsed.LOG_LEVEL,
  });
}
