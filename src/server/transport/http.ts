import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { performance } from "node:perf_hooks";
import {
  hostHeaderValidation,
  NodeStreamableHTTPServerTransport,
  originValidation,
} from "@modelcontextprotocol/node";
import { createQuantiFiCatalogAdapter } from "../../adapters/quanti-fi/catalog.js";
import type { FormulaCatalogPort } from "../../application/catalog/catalog-port.js";
import {
  createCatalogService,
  type CatalogService,
} from "../../application/catalog/catalog-service.js";
import {
  createCalculationService,
  type CalculationService,
} from "../../application/execution/calculation-service.js";
import { createDefaultFormulaExecutorRegistry } from "../../application/execution/default-executors.js";
import type { AppConfig } from "../../config/env.js";
import { writeHttpRequestLog } from "../../observability/structured-log.js";
import { createMcpServer } from "../create-server.js";
import {
  InvalidJsonRequestError,
  readJsonRequestBody,
  RequestBodyTooLargeError,
} from "../../security/request-body.js";
import { createFixedWindowRateLimiter } from "../../security/rate-limiter.js";
import type { FormulaExecutorRegistry } from "../../registry/executor-registry.js";

const HEALTH_PATH = "/healthz";
const READINESS_PATH = "/readyz";
const readyServers = new WeakSet<Server>();
const drainingServers = new WeakSet<Server>();

/**
 * Mark a listening HTTP server as draining so readiness checks fail before
 * process shutdown stops accepting new connections.
 * @param server HTTP server returned by createHttpServer or listenHttpServer.
 */
export function markHttpServerDraining(server: Server): void {
  drainingServers.add(server);
  readyServers.delete(server);
}

function writeJson(
  response: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>,
  closeConnection = false,
): void {
  if (response.destroyed || response.headersSent) return;
  const body = JSON.stringify(payload);
  if (closeConnection) {
    response.shouldKeepAlive = false;
    response.setHeader("connection", "close");
  }
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
  });
  response.end(body);
}

function requestPath(request: IncomingMessage): string | undefined {
  try {
    return new URL(request.url ?? "/", "http://localhost").pathname;
  } catch {
    return undefined;
  }
}

function registerRequestLogging(
  request: IncomingMessage,
  response: ServerResponse,
  config: AppConfig,
): void {
  const path = requestPath(request);
  if (
    request.method === "GET" &&
    (path === HEALTH_PATH || path === READINESS_PATH)
  ) {
    return;
  }

  const requestId = randomUUID();
  const startedAt = performance.now();
  response.setHeader("x-request-id", requestId);
  response.once("finish", () => {
    writeHttpRequestLog({
      requestId,
      method: request.method ?? "UNKNOWN",
      route: path === config.endpointPath ? "mcp" : "other",
      statusCode: response.statusCode,
      durationMs: performance.now() - startedAt,
    }, config.logLevel);
  });
}

function sendRequestError(response: ServerResponse, error: unknown): void {
  if (error instanceof RequestBodyTooLargeError) {
    writeJson(response, 413, { error: "REQUEST_TOO_LARGE" }, true);
    return;
  }
  if (error instanceof InvalidJsonRequestError) {
    writeJson(response, 400, { error: "INVALID_JSON" }, true);
    return;
  }
  writeJson(response, 500, { error: "INTERNAL_ERROR" }, true);
}

/**
 * Reduce configured Host header values to hostnames for the Node middleware guards.
 * The middleware helpers compare hostnames without ports; the MCP transport below
 * separately enforces the exact Host header values, including ports.
 */
function getAllowedHostnames(hostValues: readonly string[]): string[] {
  return [...new Set(hostValues.map((hostValue) => new URL("http://" + hostValue).hostname.toLowerCase()))];
}

/**
 * Reduce configured Origin URLs to hostnames for the Node middleware guard.
 * The MCP transport separately enforces the exact Origin URLs, including scheme and port.
 */
function getAllowedOriginHostnames(originValues: readonly string[]): string[] {
  return [...new Set(originValues.map((originValue) => new URL(originValue).hostname.toLowerCase()))];
}

/**
 * Resolve the rate-limit identity from either the direct socket peer or an
 * explicitly configured trusted proxy header. The proxy header must be
 * overwritten by the trusted ingress layer; arbitrary X-Forwarded-For values
 * are never parsed here.
 *
 * @param request Incoming HTTP request.
 * @param config Validated server configuration.
 * @returns A validated IP identity, or undefined when a configured proxy header is missing or invalid.
 */
function getRateLimitIdentity(request: IncomingMessage, config: AppConfig): string | undefined {
  if (config.clientIpHeader === null) {
    return request.socket.remoteAddress ?? "unknown";
  }

  const headerValue = request.headers[config.clientIpHeader];
  if (typeof headerValue !== "string") return undefined;

  const address = headerValue.trim();
  return isIP(address) === 0 ? undefined : address.toLowerCase();
}

/** Optional dependencies for transport tests and server composition. */
export interface HttpServerDependencies {
  /** Application-owned adapter for the published QuantiFi catalogue. */
  readonly catalog?: FormulaCatalogPort;
  /** Precomposed catalogue service; when supplied it replaces the default service. */
  readonly catalogService?: CatalogService;
  /** Trusted static formula registry shared by each per-request MCP server. */
  readonly executorRegistry?: FormulaExecutorRegistry;
  /** Precomposed calculation service; when supplied it replaces the default service. */
  readonly calculationService?: CalculationService;
}

/**
 * Creates the Node HTTP server. Streamable HTTP is stateless and creates a fresh
 * MCP server/transport pair for each request; shared application services keep
 * calculation admission limits consistent across those per-request server instances.
 *
 * The health and readiness endpoints intentionally bypass Host/Origin checks so
 * Cloud Run probes can reach them. They return no internal configuration or data.
 * Every MCP and ordinary application route remains protected by both guards.
 *
 * @param config Validated immutable runtime configuration.
 * @param dependencies Optional catalogue or application service overrides.
 * @returns An unstarted Node HTTP server.
 */
export function createHttpServer(
  config: AppConfig,
  dependencies: HttpServerDependencies = {},
): Server {
  const catalog = dependencies.catalog ?? createQuantiFiCatalogAdapter();
  const executorRegistry = dependencies.executorRegistry ?? createDefaultFormulaExecutorRegistry();
  const catalogService = dependencies.catalogService ?? createCatalogService(catalog, {
    calculationExecutionAvailable: executorRegistry.listFormulaIds().length > 0,
  });
  const calculationService = dependencies.calculationService
    ?? createCalculationService(catalog, executorRegistry);
  const limiter = createFixedWindowRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
  });

  // Node middleware guards are hostname-based (port-agnostic).
  const validateHost = hostHeaderValidation(getAllowedHostnames(config.allowedHosts));
  const validateOrigin = originValidation(getAllowedOriginHostnames(config.allowedOrigins));

  const server = createServer((request, response) => {
    registerRequestLogging(request, response, config);

    void (async (): Promise<void> => {
      const path = requestPath(request);
      if (path === undefined) {
        writeJson(response, 400, { error: "INVALID_REQUEST_PATH" }, true);
        return;
      }

      // Platform probes must remain reachable while an instance is starting or draining.
      if (path === HEALTH_PATH && request.method === "GET") {
        writeJson(response, 200, { status: "ok", service: "quanti-fi" });
        return;
      }
      if (path === READINESS_PATH && request.method === "GET") {
        const ready = readyServers.has(server) && !drainingServers.has(server);
        writeJson(response, ready ? 200 : 503, {
          status: ready ? "ready" : "not_ready",
          service: "quanti-fi",
        });
        return;
      }

      if (!validateHost(request, response) || !validateOrigin(request, response)) return;

      if (path !== config.endpointPath) {
        writeJson(response, 404, { error: "NOT_FOUND" }, true);
        return;
      }

      const identity = getRateLimitIdentity(request, config);
      if (identity === undefined) {
        writeJson(response, 400, { error: "INVALID_CLIENT_IDENTITY" }, true);
        return;
      }
      if (!limiter.allow(identity)) {
        response.setHeader("retry-after", String(Math.ceil(config.rateLimitWindowMs / 1_000)));
        writeJson(response, 429, { error: "RATE_LIMITED" }, true);
        return;
      }

      let parsedBody: unknown | undefined;
      if (request.method === "POST") {
        parsedBody = await readJsonRequestBody(
          request,
          config.maxRequestBytes,
          request.headers["content-length"],
        );
      }

      const mcpServer = createMcpServer({ catalogService, calculationService, executorRegistry });
      const transport = new NodeStreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableDnsRebindingProtection: true,
        // The Streamable HTTP transport compares raw Host and Origin headers exactly.
        allowedHosts: [...config.allowedHosts],
        allowedOrigins: [...config.allowedOrigins],
      });
      await mcpServer.connect(transport);

      let closed = false;
      const cleanup = (): void => {
        if (closed) return;
        closed = true;
        void transport.close().catch(() => undefined);
        void mcpServer.close().catch(() => undefined);
      };
      response.once("close", cleanup);

      try {
        await transport.handleRequest(request, response, parsedBody);
      } catch (error) {
        cleanup();
        if (!response.headersSent) {
          sendRequestError(response, error);
        } else if (!response.destroyed) {
          response.destroy();
        }
      }
    })().catch((error: unknown) => {
      sendRequestError(response, error);
    });
  });

  server.once("listening", () => {
    if (!drainingServers.has(server)) readyServers.add(server);
  });
  server.once("close", () => {
    readyServers.delete(server);
    drainingServers.delete(server);
  });

  server.requestTimeout = config.requestTimeoutMs;
  server.headersTimeout = Math.min(config.requestTimeoutMs, 15_000);
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 100;

  server.on("clientError", (_error, socket) => {
    if (socket.writable) {
      socket.end("HTTP/1.1 400 Bad Request\\r\\nConnection: close\\r\\n\\r\\n");
    }
  });

  return server;
}

/**
 * Starts the HTTP listener and marks it ready once Node confirms it is listening.
 * @param config Validated runtime settings for the listener.
 * @param dependencies Optional application-service overrides.
 * @returns The listening HTTP server.
 * @throws Error When the server cannot bind to the configured host or port.
 */
export async function listenHttpServer(
  config: AppConfig,
  dependencies: HttpServerDependencies = {},
): Promise<Server> {
  const server = createHttpServer(config, dependencies);

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error): void => reject(error);
    server.once("error", onError);
    server.listen(config.port, config.host, () => {
      server.off("error", onError);
      resolve();
    });
  });

  return server;
}
