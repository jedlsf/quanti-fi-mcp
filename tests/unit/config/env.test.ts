import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { parseConfig } from "../../../src/config/env.js";

describe("parseConfig", () => {
  it("provides safe local defaults", () => {
    expect(parseConfig({})).toEqual({
      nodeEnv: "development",
      port: 8_080,
      host: "127.0.0.1",
      transport: "http",
      endpointPath: "/mcp",
      maxRequestBytes: 65_536,
      rateLimitWindowMs: 60_000,
      rateLimitMaxRequests: 120,
      logLevel: "info",
    });
  });

  it("normalizes valid environment values", () => {
    expect(parseConfig({
      NODE_ENV: "production",
      PORT: "9090",
      HOST: "0.0.0.0",
      MCP_TRANSPORT: "stdio",
      MCP_ENDPOINT_PATH: "/finance/mcp",
      MAX_REQUEST_BYTES: "131072",
      RATE_LIMIT_WINDOW_MS: "30000",
      RATE_LIMIT_MAX_REQUESTS: "45",
      LOG_LEVEL: "warn",
    })).toEqual({
      nodeEnv: "production",
      port: 9_090,
      host: "0.0.0.0",
      transport: "stdio",
      endpointPath: "/finance/mcp",
      maxRequestBytes: 131_072,
      rateLimitWindowMs: 30_000,
      rateLimitMaxRequests: 45,
      logLevel: "warn",
    });
  });

  it("rejects a port outside the TCP range", () => {
    expect(() => parseConfig({ PORT: "65536" })).toThrow(ZodError);
  });

  it("rejects malformed endpoint paths", () => {
    expect(() => parseConfig({ MCP_ENDPOINT_PATH: "/mcp?debug=true" })).toThrow(ZodError);
    expect(() => parseConfig({ MCP_ENDPOINT_PATH: "mcp" })).toThrow(ZodError);
  });

  it("bounds request size and rate limit configuration", () => {
    expect(() => parseConfig({ MAX_REQUEST_BYTES: "1048577" })).toThrow(ZodError);
    expect(() => parseConfig({ RATE_LIMIT_MAX_REQUESTS: "0" })).toThrow(ZodError);
  });

  it("returns a frozen configuration object", () => {
    expect(Object.isFrozen(parseConfig({}))).toBe(true);
  });
});
