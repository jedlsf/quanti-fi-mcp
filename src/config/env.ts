import { z } from "zod";

const endpointPathPattern = /^\/(?:[A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)?$/;
const hostListSchema = z.string().default("")
  .transform((value) => value.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean))
  .refine((items) => items.every((item) => {
    const match = /^([a-z0-9.-]+)(?::([0-9]{1,5}))?$/.exec(item);
    if (match === null) return false;
    const port = match[2];
    return port === undefined || (Number(port) >= 1 && Number(port) <= 65_535);
  }));
const originListSchema = z.string().default("")
  .transform((value) => value.split(",").map((item) => item.trim()).filter(Boolean))
  .refine((items) => items.every((item) => {
    try {
      const url = new URL(item);
      return (url.protocol === "http:" || url.protocol === "https:")
        && url.origin === item
        && url.username.length === 0
        && url.password.length === 0;
    } catch {
      return false;
    }
  }));

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(8_080),
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  MCP_TRANSPORT: z.enum(["http", "stdio"]).default("stdio"),
  MCP_ENDPOINT_PATH: z.string().regex(endpointPathPattern).default("/mcp"),
  MCP_ALLOWED_HOSTS: hostListSchema,
  MCP_ALLOWED_ORIGINS: originListSchema,
  MCP_CLIENT_IP_HEADER: z.string().trim().default("").transform((value) => value.toLowerCase()).refine((value) => value.length === 0 || (/^x-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value !== "x-forwarded-for" && !["host", "authorization", "cookie"].includes(value))),
  MAX_REQUEST_BYTES: z.coerce.number().int().min(1_024).max(1_048_576).default(65_536),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(30_000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1_000).max(3_600_000).default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).max(10_000).default(120),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

/** Validated immutable application configuration. */
export interface AppConfig {
  /** Validated application runtime mode. */
  readonly nodeEnv: "development" | "test" | "production";
  /** TCP port used by the HTTP listener. */
  readonly port: number;
  /** Network interface address used for the HTTP listener. */
  readonly host: string;
  /** Server transport selected at startup. */
  readonly transport: "http" | "stdio";
  /** HTTP path that accepts MCP Streamable HTTP requests. */
  readonly endpointPath: string;
  /** Exact Host header values, including a port when the request Host header has one. */
  readonly allowedHosts: readonly string[];
  /** Exact Origin header values, including scheme and optional port. */
  readonly allowedOrigins: readonly string[];
  /** Optional trusted reverse-proxy header containing one validated client IP address. */
  readonly clientIpHeader: string | null;
  /** Maximum HTTP request body size in bytes. */
  readonly maxRequestBytes: number;
  /** Node HTTP request timeout in milliseconds. */
  readonly requestTimeoutMs: number;
  /** Duration of the in-memory fixed rate-limit window in milliseconds. */
  readonly rateLimitWindowMs: number;
  /** Maximum requests accepted per identity during one rate-limit window. */
  readonly rateLimitMaxRequests: number;
  /** Minimum severity emitted by structured HTTP request logging. */
  readonly logLevel: "debug" | "info" | "warn" | "error";
}

/**
 * Parse and validate environment values.
 * @param environment Environment variables; defaults to process.env.
 * @returns Frozen application configuration with frozen allowlists.
 * @throws ZodError when a supplied value is invalid.
 */
export function parseConfig(environment: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = environmentSchema.parse(environment);
  const allowedHosts = parsed.MCP_ALLOWED_HOSTS.length > 0
    ? parsed.MCP_ALLOWED_HOSTS
    : [`localhost:${parsed.PORT}`, `127.0.0.1:${parsed.PORT}`];
  const allowedOrigins = parsed.MCP_ALLOWED_ORIGINS.length > 0
    ? parsed.MCP_ALLOWED_ORIGINS
    : [`http://localhost:${parsed.PORT}`, `http://127.0.0.1:${parsed.PORT}`];

  return Object.freeze({
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    host: parsed.HOST,
    transport: parsed.MCP_TRANSPORT,
    endpointPath: parsed.MCP_ENDPOINT_PATH,
    allowedHosts: Object.freeze([...allowedHosts]),
    allowedOrigins: Object.freeze([...allowedOrigins]),
    clientIpHeader: parsed.MCP_CLIENT_IP_HEADER.length === 0 ? null : parsed.MCP_CLIENT_IP_HEADER,
    maxRequestBytes: parsed.MAX_REQUEST_BYTES,
    requestTimeoutMs: parsed.REQUEST_TIMEOUT_MS,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
    rateLimitMaxRequests: parsed.RATE_LIMIT_MAX_REQUESTS,
    logLevel: parsed.LOG_LEVEL,
  });
}
