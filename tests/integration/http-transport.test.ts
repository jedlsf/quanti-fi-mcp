import { createServer, request as httpRequest, type OutgoingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { parseConfig } from "../../src/config/env.js";
import { createHttpServer } from "../../src/server/transport/http.js";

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
): Promise<{ readonly statusCode: number; readonly body: string }> {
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
      }));
    });
    outgoing.once("error", reject);
    if (options.body !== undefined) outgoing.write(options.body);
    outgoing.end();
  });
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

  it("serves a health response without exposing internal runtime details", async () => {
    const { url } = await startServer();
    const response = await sendRequest(`${url}/healthz`);

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body) as unknown).toEqual({ status: "ok", service: "quanti-fi" });
  });

  it("accepts a configured Origin using hostname-based Node middleware validation", async () => {
    const { url, port } = await startServer();
    const response = await sendRequest(`${url}/healthz`, {
      headers: { origin: `http://127.0.0.1:${port}` },
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body) as unknown).toEqual({ status: "ok", service: "quanti-fi" });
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

  it("rejects disallowed Host headers", async () => {
    const { url } = await startServer();
    const response = await sendRequest(`${url}/healthz`, {
      headers: { host: "attacker.example" },
    });

    expect(response.statusCode).toBe(403);
  });

  it("rejects disallowed Origin headers", async () => {
    const { url } = await startServer();
    const response = await sendRequest(`${url}/healthz`, {
      headers: { origin: "https://attacker.example" },
    });

    expect(response.statusCode).toBe(403);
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
});
