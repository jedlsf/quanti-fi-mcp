/** Public integration entrypoint for QuantiFi MCP. */
export { parseConfig, type AppConfig } from "./config/env.js";
export {
  SERVER_VERSION,
  QUANTIFI_SDK_VERSION,
  SUPPORTED_CATALOG_SCHEMA_VERSION,
} from "./config/version.js";
export {
  QUANTIFI_FI_MCP_ERROR_CODES,
  QuantiFiMcpError,
  type ErrorDetails,
  type QuantiFiMcpErrorCode,
  type QuantiFiMcpErrorInput,
} from "./core/errors/index.js";
export type { JsonObject, JsonPrimitive, JsonValue } from "./core/types/index.js";
export { createQuantiFiCatalogAdapter } from "./adapters/quanti-fi/catalog.js";
export {
  createCatalogService,
  type CatalogService,
  type ListDomainsInput,
  type SearchFormulasInput,
  type QuantiFiMcpInfo,
  type QuantiFiMcpDomainSummary,
} from "./application/catalog/catalog-service.js";
export type {
  CatalogDomainSummary,
  CatalogFormulaDescriptor,
  CatalogStats,
  FormulaCatalogPort,
} from "./application/catalog/catalog-port.js";
export { createMcpServer, type CreateMcpServerOptions } from "./server/create-server.js";
export { createHttpServer, listenHttpServer, type HttpServerDependencies } from "./server/transport/http.js";
export { startStdioServer } from "./server/transport/stdio.js";
export { createFixedWindowRateLimiter, type FixedWindowRateLimiterOptions, type RateLimiter } from "./security/rate-limiter.js";
export {
  InvalidJsonRequestError,
  RequestBodyTooLargeError,
  readJsonRequestBody,
} from "./security/request-body.js";
export { main } from "./main.js";
