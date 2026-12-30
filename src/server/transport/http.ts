import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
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
import { createMcpServer } from "../create-server.js";
import {
  InvalidJsonRequestError,
  readJsonRequestBody,
  RequestBodyTooLargeError,
} from "../../security/request-body.js";
import { createFixedWindowRateLimiter } from "../../security/rate-limiter.js";

const HEALTH_PATH = "/healthz";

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

/** Optional dependencies for transport tests and server composition. */
export interface HttpServerDependencies {
  readonly catalog?: FormulaCatalogPort;
  readonly catalogService?: CatalogService;
  readonly calculationService?: CalculationService;
}

/**
 * Creates the Node HTTP server. Streamable HTTP is stateless and creates a fresh
 * MCP server/transport pair for each request; shared application services keep
 * calculation admission limits consistent across those per-request server instances.
 * @param config Validated immutable runtime configuration.
 * @param dependencies Optional catalogue or application service overrides.
 * @returns An unstarted Node HTTP server.
 */
export function createHttpServer(
  config: AppConfig,
  dependencies: HttpServerDependencies = {},
): Server {
  const catalog = dependencies.catalog ?? createQuantiFiCatalogAdapter();
  const catalogService = dependencies.catalogService ?? createCatalogService(catalog);
  const calculationService = dependencies.calculationService
    ?? createCalculationService(catalog, createDefaultFormulaExecutorRegistry());
  const limiter = createFixedWindowRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.rateLimitMaxRequests,
  });

  // Node middleware guards are hostname-based (port-agnostic).
  const validateHost = hostHeaderValidation(getAllowedHostnames(config.allowedHosts));
  const validateOrigin = originValidation(getAllowedOriginHostnames(config.allowedOrigins));

  const server = createServer((request, response) => {
    void (async (): Promise<void> => {
      const path = requestPath(request);
      if (path === undefined) {
        writeJson(response, 400, { error: "INVALID_REQUEST_PATH" }, true);
        return;
      }

      if (!validateHost(request, response) || !validateOrigin(request, response)) return;

      if (path === HEALTH_PATH && request.method === "GET") {
        writeJson(response, 200, { status: "ok", service: "quanti-fi" });
        return;
      }

      if (path !== config.endpointPath) {
        writeJson(response, 404, { error: "NOT_FOUND" }, true);
        return;
      }

      const identity = request.socket.remoteAddress ?? "unknown";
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

      const mcpServer = createMcpServer({ catalogService, calculationService });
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
 * Create and listen on the configured HTTP host and port.
 * @param config Validated immutable runtime configuration.
 * @param dependencies Optional catalogue or application service overrides.
 * @returns The listening Node HTTP server.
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
