import { createServer, request as httpRequest, type OutgoingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { parseConfig } from "../../src/config/env.js";
import {
  createHttpServer,
  markHttpServerDraining,
} from "../../src/server/transport/http.js";

interface HttpTestResponse {
  readonly statusCode: number;
  readonly body: string;
  readonly contentType: string;
}

async function reservePort(): Promise<number> {
  const probe: Server = createServer();
  await new Promise<void>((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const address = probe.address() as AddressInfo;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => error === undefined ? resolve() : reject(error));
  });
  return address.port;
}

async function sendRequest(
  url: string,
  options: { readonly method?: string; readonly headers?: OutgoingHttpHeaders; readonly body?: string } = {},
): Promise<HttpTestResponse> {
  return new Promise((resolve, reject) => {
    const outgoing = httpRequest(url, {
      method: options.method ?? "GET",
      ...(options.headers === undefined ? {} : { headers: options.headers }),
    }, (incoming) => {
      const chunks: Buffer[] = [];
      incoming.on("data", (chunk: Buffer | string) => chunks.push(Buffer.from(chunk)));
      incoming.on("end", () => resolve({
        statusCode: incoming.statusCode ?? 0,
        body: Buffer.concat(chunks).toString("utf8"),
        contentType: incoming.headers["content-type"] ?? "",
      }));
    });
    outgoing.once("error", reject);
    if (options.body !== undefined) outgoing.write(options.body);
    outgoing.end();
  });
}

function parseMcpResponse(response: HttpTestResponse): Record<string, unknown> {
  if (response.contentType.includes("text/event-stream")) {
    const dataLines = response.body.split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice("data:".length).trim())
      .filter(Boolean);
    const lastData = dataLines.at(-1);
    if (lastData === undefined) {
      throw new Error("The MCP SSE response did not contain a data event.");
    }
    return JSON.parse(lastData) as Record<string, unknown>;
  }
  return JSON.parse(response.body) as Record<string, unknown>;
}

async function sendMcpMessage(
  url: string,
  message: Record<string, unknown>,
  protocolVersion?: string,
): Promise<Record<string, unknown>> {
  const response = await sendRequest(`${url}/mcp`, {
    method: "POST",
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      ...(protocolVersion === undefined ? {} : { "mcp-protocol-version": protocolVersion }),
    },
    body: JSON.stringify(message),
  });

  expect(response.statusCode).toBe(200);
  const payload = parseMcpResponse(response);
  expect(payload.error).toBeUndefined();
  return payload;
}

describe("stateless HTTP transport", () => {
  const servers: Server[] = [];

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve, reject) => {
      server.close((error) => error === undefined ? resolve() : reject(error));
    })));
  });

  async function startServer(overrides: NodeJS.ProcessEnv = {}) {
    const port = await reservePort();
    const config = parseConfig({
      NODE_ENV: "test",
      PORT: String(port),
      LOG_LEVEL: "error",
      ...overrides,
    });
    const server = createHttpServer(config);
    servers.push(server);
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    });
    return { server, url: `http://127.0.0.1:${port}`, port };
  }

  it("serves a minimal liveness response", async () => {
    const { url } = await startServer();
    const response = await sendRequest(`${url}/healthz`);

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body) as unknown).toEqual({ status: "ok", service: "quanti-fi" });
  });

  it("serves readiness only while the listener is accepting work", async () => {
    const { server, url } = await startServer();
    const ready = await sendRequest(`${url}/readyz`);

    expect(ready.statusCode).toBe(200);
    expect(JSON.parse(ready.body) as unknown).toEqual({ status: "ready", service: "quanti-fi" });

    markHttpServerDraining(server);
    const draining = await sendRequest(`${url}/readyz`);
    expect(draining.statusCode).toBe(503);
    expect(JSON.parse(draining.body) as unknown).toEqual({ status: "not_ready", service: "quanti-fi" });

    // Probe paths intentionally bypass Host/Origin guards and expose no internals.
    const health = await sendRequest(`${url}/healthz`, {
      headers: { host: "untrusted-probe.example" },
    });
    expect(health.statusCode).toBe(200);
  });

  it("accepts exact configured Host and Origin values at the Streamable HTTP transport", async () => {
    const { url, port } = await startServer();
    const response = await sendRequest(`${url}/mcp`, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        origin: `http://127.0.0.1:${port}`,
      },
      body: "{}",
    });

    // The deliberately malformed JSON-RPC payload should reach MCP validation
    // and return a protocol error, not be rejected by either Host/Origin guard.
    expect(response.statusCode).toBe(400);
  });

  it("rejects requests outside the configured MCP route", async () => {
    const { url } = await startServer();
    const response = await sendRequest(`${url}/not-mcp`);

    expect(response.statusCode).toBe(404);
    expect(JSON.parse(response.body) as unknown).toEqual({ error: "NOT_FOUND" });
  });

  it("rejects disallowed Host headers on MCP routes", async () => {
    const { url } = await startServer();
    const response = await sendRequest(`${url}/mcp`, {
      headers: { host: "attacker.example" },
    });

    expect(response.statusCode).toBe(403);
  });

  it("rejects disallowed Origin headers on MCP routes", async () => {
    const { url } = await startServer();
    const response = await sendRequest(`${url}/mcp`, {
      headers: { origin: "https://attacker.example" },
    });

    expect(response.statusCode).toBe(403);
  });

  it("uses the configured trusted proxy IP header for rate-limit identity", async () => {
    const { url } = await startServer({
      MCP_CLIENT_IP_HEADER: "x-quanti-fi-client-ip",
      RATE_LIMIT_MAX_REQUESTS: "1",
    });
    const request = (address: string) => sendRequest(`${url}/mcp`, {
      headers: { "x-quanti-fi-client-ip": address },
    });

    const first = await request("192.0.2.10");
    const repeated = await request("192.0.2.10");
    const separate = await request("192.0.2.11");

    expect(first.statusCode).not.toBe(429);
    expect(repeated.statusCode).toBe(429);
    expect(JSON.parse(repeated.body) as unknown).toEqual({ error: "RATE_LIMITED" });
    expect(separate.statusCode).not.toBe(429);
  });

  it("fails closed when the configured trusted proxy IP header is missing or invalid", async () => {
    const { url } = await startServer({ MCP_CLIENT_IP_HEADER: "x-quanti-fi-client-ip" });
    const missing = await sendRequest(`${url}/mcp`);
    const invalid = await sendRequest(`${url}/mcp`, {
      headers: { "x-quanti-fi-client-ip": "spoofed, 192.0.2.10" },
    });

    expect(missing.statusCode).toBe(400);
    expect(JSON.parse(missing.body) as unknown).toEqual({ error: "INVALID_CLIENT_IDENTITY" });
    expect(invalid.statusCode).toBe(400);
    expect(JSON.parse(invalid.body) as unknown).toEqual({ error: "INVALID_CLIENT_IDENTITY" });
  });

  it("rejects oversized JSON bodies before invoking the MCP server", async () => {
    const { url } = await startServer({ MAX_REQUEST_BYTES: "1024" });
    const body = JSON.stringify({ jsonrpc: "2.0", method: "initialize", id: 1, params: {} }).padEnd(1_025, " ");
    const response = await sendRequest(`${url}/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": String(Buffer.byteLength(body)),
      },
      body,
    });

    expect(response.statusCode).toBe(413);
    expect(JSON.parse(response.body) as unknown).toEqual({ error: "REQUEST_TOO_LARGE" });
  });

  it("completes MCP initialize, tools/list, and a discovery tool call across stateless requests", async () => {
    const { url } = await startServer();
    const initialized = await sendMcpMessage(url, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "quanti-fi-mcp-integration-test", version: "1.0.0" },
      },
    });
    const initializeResult = initialized.result as Record<string, unknown>;
    const protocolVersion = initializeResult.protocolVersion as string;
    expect(protocolVersion).toBe("2025-06-18");

    const listed = await sendMcpMessage(url, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    }, protocolVersion);
    const listResult = listed.result as {
      tools?: Array<{
        name: string;
        title?: string;
        outputSchema?: unknown;
        annotations?: {
          readOnlyHint?: unknown;
          destructiveHint?: unknown;
          idempotentHint?: unknown;
          openWorldHint?: unknown;
        };
      }>;
    };
    expect(listResult.tools?.map((tool) => tool.name).sort()).toEqual([
      "quanti_fi_calculate",
      "quanti_fi_calculate_batch",
      "quanti_fi_describe_formula",
      "quanti_fi_get_info",
      "quanti_fi_list_domains",
      "quanti_fi_list_formulas",
      "quanti_fi_search_formulas",
    ]);
    expect(listResult.tools).toHaveLength(7);
    for (const tool of listResult.tools ?? []) {
      expect(tool.title).toEqual(expect.any(String));
      expect(tool.outputSchema).toBeDefined();
      expect(tool.annotations).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    }

    const called = await sendMcpMessage(url, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "quanti_fi_get_info",
        arguments: {},
      },
    }, protocolVersion);
    const callResult = called.result as { structuredContent?: Record<string, unknown> };
    expect(callResult.structuredContent?.name).toBe("quanti-fi");
    expect(callResult.structuredContent?.calculationExecutionAvailable).toBe(true);
    expect(callResult.structuredContent?.capabilities).toContain("formula.calculation");
  });
});
