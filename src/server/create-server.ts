import { McpServer } from "@modelcontextprotocol/server";
import { createQuantiFiCatalogAdapter } from "../adapters/quanti-fi/catalog.js";
import type { FormulaCatalogPort } from "../application/catalog/catalog-port.js";
import {
  createCatalogService,
  type CatalogService,
} from "../application/catalog/catalog-service.js";
import { SERVER_VERSION } from "../config/version.js";
import { registerCatalogTools } from "./tools/catalog-tools.js";

/** Dependencies accepted by the MCP server factory. */
export interface CreateMcpServerOptions {
  readonly catalog?: FormulaCatalogPort;
  readonly catalogService?: CatalogService;
}

/**
 * Creates an MCP server with the four read-only discovery tools.
 * No calculation executor or dynamic SDK dispatch is registered.
 * @param options Optional catalogue adapter/service overrides for testing and composition.
 * @returns A configured MCP server instance.
 */
export function createMcpServer(options: CreateMcpServerOptions = {}): McpServer {
  const catalogService = options.catalogService
    ?? createCatalogService(options.catalog ?? createQuantiFiCatalogAdapter());
  const server = new McpServer({
    name: "quanti-fi",
    version: SERVER_VERSION,
  });

  registerCatalogTools(server, catalogService);
  return server;
}
