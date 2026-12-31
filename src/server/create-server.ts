import { McpServer } from "@modelcontextprotocol/server";
import { createQuantiFiCatalogAdapter } from "../adapters/quanti-fi/catalog.js";
import type { FormulaCatalogPort } from "../application/catalog/catalog-port.js";
import {
  createCatalogService,
  type CatalogService,
} from "../application/catalog/catalog-service.js";
import {
  createCalculationService,
  type CalculationService,
} from "../application/execution/calculation-service.js";
import { createDefaultFormulaExecutorRegistry } from "../application/execution/default-executors.js";
import type { FormulaExecutorRegistry } from "../registry/executor-registry.js";
import { SERVER_VERSION } from "../config/version.js";
import { registerCatalogTools } from "./tools/catalog-tools.js";
import { registerCalculationTools } from "./tools/calculation-tools.js";

/** Dependencies accepted by the MCP server factory. */
export interface CreateMcpServerOptions {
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
 * Creates an MCP server with four read-only discovery tools and the generated static calculation tool.
 * SDK operation calls are statically imported at build time; runtime requests cannot select modules or members.
 * @param options Optional catalogue, registry, and service overrides for composition and testing.
 * @returns A configured MCP server instance.
 */
export function createMcpServer(options: CreateMcpServerOptions = {}): McpServer {
  const catalog = options.catalog ?? createQuantiFiCatalogAdapter();
  const executorRegistry = options.executorRegistry ?? createDefaultFormulaExecutorRegistry();
  const catalogService = options.catalogService ?? createCatalogService(catalog, {
    calculationExecutionAvailable: executorRegistry.listFormulaIds().length > 0,
  });
  const calculationService = options.calculationService ?? createCalculationService(catalog, executorRegistry);

  const server = new McpServer({
    name: "quanti-fi",
    version: SERVER_VERSION,
  });

  registerCatalogTools(server, catalogService);
  registerCalculationTools(server, calculationService);
  return server;
}
