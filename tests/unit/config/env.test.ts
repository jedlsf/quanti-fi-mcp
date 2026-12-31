import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { parseConfig } from "../../../src/config/env.js";

describe("parseConfig", () => {
  it("provides safe local defaults", () => {
    expect(parseConfig({})).toEqual({
      nodeEnv: "development",
      port: 8_080,
      host: "127.0.0.1",
      transport: "stdio",
      endpointPath: "/mcp",
      allowedHosts: ["localhost:8080", "127.0.0.1:8080"],
      allowedOrigins: ["http://localhost:8080", "http://127.0.0.1:8080"],
      clientIpHeader: null,
      maxRequestBytes: 65_536,
      requestTimeoutMs: 30_000,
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
      MCP_ALLOWED_HOSTS: "mcp.example.com,api.example.com:443",
      MCP_ALLOWED_ORIGINS: "https://client.example.com,https://app.example.com:8443",
      MCP_CLIENT_IP_HEADER: "X-QuantiFi-Client-IP",
      MAX_REQUEST_BYTES: "131072",
      REQUEST_TIMEOUT_MS: "45000",
      RATE_LIMIT_WINDOW_MS: "30000",
      RATE_LIMIT_MAX_REQUESTS: "45",
      LOG_LEVEL: "warn",
    })).toEqual({
      nodeEnv: "production",
      port: 9_090,
      host: "0.0.0.0",
      transport: "stdio",
      endpointPath: "/finance/mcp",
      allowedHosts: ["mcp.example.com", "api.example.com:443"],
      allowedOrigins: ["https://client.example.com", "https://app.example.com:8443"],
      clientIpHeader: "x-quantifi-client-ip",
      maxRequestBytes: 131_072,
      requestTimeoutMs: 45_000,
      rateLimitWindowMs: 30_000,
      rateLimitMaxRequests: 45,
      logLevel: "warn",
    });
  });

  it("derives local allowlists from a custom port", () => {
    const config = parseConfig({ PORT: "9091" });
    expect(config.allowedHosts).toEqual(["localhost:9091", "127.0.0.1:9091"]);
    expect(config.allowedOrigins).toEqual(["http://localhost:9091", "http://127.0.0.1:9091"]);
    expect(config.clientIpHeader).toBeNull();
  });

  it("rejects a port outside the TCP range", () => {
    expect(() => parseConfig({ PORT: "65536" })).toThrow(ZodError);
  });

  it("rejects malformed endpoint paths", () => {
    expect(() => parseConfig({ MCP_ENDPOINT_PATH: "/mcp?debug=true" })).toThrow(ZodError);
    expect(() => parseConfig({ MCP_ENDPOINT_PATH: "mcp" })).toThrow(ZodError);
  });

  it("rejects malformed trusted client IP header names", () => {
    expect(() => parseConfig({ MCP_CLIENT_IP_HEADER: "X-Forwarded-For" })).toThrow(ZodError);
    expect(() => parseConfig({ MCP_CLIENT_IP_HEADER: "X-Forwarded-For,Host" })).toThrow(ZodError);
    expect(() => parseConfig({ MCP_CLIENT_IP_HEADER: "x-client-ip:spoof" })).toThrow(ZodError);
  });

  it("rejects malformed Host and Origin allowlist values", () => {
    expect(() => parseConfig({ MCP_ALLOWED_HOSTS: "https://example.com" })).toThrow(ZodError);
    expect(() => parseConfig({ MCP_ALLOWED_HOSTS: "api.example.com:99999" })).toThrow(ZodError);
    expect(() => parseConfig({ MCP_ALLOWED_ORIGINS: "client.example.com" })).toThrow(ZodError);
  });

  it("bounds request size, timeouts and rate limit configuration", () => {
    expect(() => parseConfig({ MAX_REQUEST_BYTES: "1048577" })).toThrow(ZodError);
    expect(() => parseConfig({ REQUEST_TIMEOUT_MS: "999" })).toThrow(ZodError);
    expect(() => parseConfig({ RATE_LIMIT_MAX_REQUESTS: "0" })).toThrow(ZodError);
  });

  it("returns a frozen configuration object and frozen allowlists", () => {
    const config = parseConfig({});
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.allowedHosts)).toBe(true);
    expect(Object.isFrozen(config.allowedOrigins)).toBe(true);
  });
});
