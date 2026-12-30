import {
  SUPPORTED_CATALOG_SCHEMA_VERSION,
  QUANTIFI_SDK_VERSION,
  SERVER_VERSION,
} from "../../config/version.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import type {
  CatalogDomainCategory,
  CatalogFormulaDescriptor,
  FormulaCatalogPort,
} from "./catalog-port.js";

/** Options for selecting the domain taxonomy exposed to an MCP client. */
export interface ListDomainsInput {
  readonly includeFoundations?: boolean;
  readonly includeTaxCapability?: boolean;
}

/** Search inputs for implemented QuantiFi formula discovery. */
export interface SearchFormulasInput {
  readonly query: string;
  readonly domainId?: string;
}

/** Domain information limited to formulas eligible for metadata discovery. */
export interface QuantiFiMcpDomainSummary {
  readonly id: string;
  readonly name: string;
  readonly category: CatalogDomainCategory;
  readonly summary: string;
  readonly importPath?: string;
  readonly discoverableFormulaCount: number;
  readonly validatedFormulaCount: number;
}

/** MCP capability identifiers advertised by QuantiFi MCP. */
export type QuantiFiMcpCapability =
  | "catalogue.discovery"
  | "formula.metadata"
  | "formula.calculation";

/** Describes the runtime and the upstream catalogue contract. */
export interface QuantiFiMcpInfo {
  readonly name: "quanti-fi";
  readonly displayName: "QuantiFi";
  readonly serverVersion: string;
  readonly sdkPackage: "@thezelijah/quanti-fi";
  readonly sdkVersion: string;
  readonly catalogueSchemaVersion: string;
  readonly discoverableFormulaCount: number;
  readonly discoverableOperationCount: number;
  readonly capabilities: readonly QuantiFiMcpCapability[];
  readonly calculationExecutionAvailable: boolean;
}

/** Configuration for the discovery service's advertised capabilities. */
export interface CatalogServiceOptions {
  /** True only when the composed MCP server has at least one static executor. */
  readonly calculationExecutionAvailable?: boolean;
}

/** Application API for read-only catalogue discovery. */
export interface CatalogService {
  getInfo(): QuantiFiMcpInfo;
  listDomains(input?: ListDomainsInput): readonly QuantiFiMcpDomainSummary[];
  searchFormulas(input: SearchFormulasInput): readonly CatalogFormulaDescriptor[];
  describeFormula(formulaId: string): CatalogFormulaDescriptor;
}

/**
 * Validates the upstream schema version once and creates the discovery use cases.
 * An unknown schema fails closed instead of allowing an unreviewed contract change.
 * @param catalog Application-owned port backed by the QuantiFi catalogue.
 * @param options Capabilities available in the composed MCP server.
 * @returns Immutable info, domain-list, search and exact-description use cases.
 * @throws QuantiFiMcpError When the upstream schema version is unsupported.
 */
export function createCatalogService(
  catalog: FormulaCatalogPort,
  options: CatalogServiceOptions = {},
): CatalogService {
  if (catalog.schemaVersion !== SUPPORTED_CATALOG_SCHEMA_VERSION) {
    throw new QuantiFiMcpError({
      code: "CATALOG_SCHEMA_INCOMPATIBLE",
      message: "The installed QuantiFi formula catalogue schema is not supported by this MCP release.",
      details: {
        expectedSchemaVersion: SUPPORTED_CATALOG_SCHEMA_VERSION,
        actualSchemaVersion: catalog.schemaVersion,
      },
    });
  }

  const calculationExecutionAvailable = options.calculationExecutionAvailable ?? false;
  const capabilities: readonly QuantiFiMcpCapability[] = Object.freeze([
    "catalogue.discovery",
    "formula.metadata",
    ...(calculationExecutionAvailable ? ["formula.calculation" as const] : []),
  ]);

  return Object.freeze({
    getInfo: (): QuantiFiMcpInfo => {
      const formulas = catalog.listFormulaCatalog({ implementationStatus: "implemented" });
      return Object.freeze({
        name: "quanti-fi",
        displayName: "QuantiFi",
        serverVersion: SERVER_VERSION,
        sdkPackage: "@thezelijah/quanti-fi",
        sdkVersion: QUANTIFI_SDK_VERSION,
        catalogueSchemaVersion: catalog.schemaVersion,
        discoverableFormulaCount: formulas.length,
        discoverableOperationCount: formulas.reduce((total, formula) => total + formula.operations.length, 0),
        capabilities,
        calculationExecutionAvailable,
      });
    },

    listDomains: (input: ListDomainsInput = {}): readonly QuantiFiMcpDomainSummary[] => {
      const includeFoundations = input.includeFoundations ?? true;
      const includeTaxCapability = input.includeTaxCapability ?? true;

      const domains = catalog.listDomains().filter((domain) => {
        const isFoundation = domain.category === "mathematical" || domain.category === "shared-foundation";
        const isTaxCapability = domain.category === "cross-cutting";
        return (includeFoundations || !isFoundation) && (includeTaxCapability || !isTaxCapability);
      });

      return Object.freeze(domains.map((domain) => Object.freeze({
        id: domain.id,
        name: domain.name,
        category: domain.category,
        summary: domain.summary,
        ...(domain.importPath === undefined ? {} : { importPath: domain.importPath }),
        discoverableFormulaCount: domain.implementedFormulaCount,
        validatedFormulaCount: catalog.listFormulaCatalog({
          domainId: domain.id,
          implementationStatus: "implemented",
          validationStatus: "validated",
        }).length,
      })));
    },

    searchFormulas: (input: SearchFormulasInput): readonly CatalogFormulaDescriptor[] => {
      if (typeof input.query !== "string" || input.query.trim().length === 0 || input.query.length > 200) {
        throw new QuantiFiMcpError({
          code: "INVALID_ARGUMENT",
          message: "query must contain between 1 and 200 characters.",
        });
      }

      const domainId = input.domainId?.trim();
      if (domainId !== undefined && (domainId.length === 0 || domainId.length > 64)) {
        throw new QuantiFiMcpError({
          code: "INVALID_ARGUMENT",
          message: "domainId must contain between 1 and 64 characters when supplied.",
        });
      }

      return catalog.searchFormulaCatalog(input.query.trim(), {
        ...(domainId === undefined ? {} : { domainId }),
        implementationStatus: "implemented",
      });
    },

    describeFormula: (formulaId: string): CatalogFormulaDescriptor => {
      if (typeof formulaId !== "string" || formulaId.trim().length === 0 || formulaId.length > 128) {
        throw new QuantiFiMcpError({
          code: "INVALID_ARGUMENT",
          message: "formulaId must contain between 1 and 128 characters.",
        });
      }

      const descriptor = catalog.getFormulaDescriptor(formulaId.trim());
      if (descriptor === undefined) {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_FOUND",
          message: "The requested formula ID is not present in the QuantiFi catalogue.",
          details: { formulaId: formulaId.trim() },
        });
      }
      if (descriptor.implementationStatus !== "implemented") {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_IMPLEMENTED",
          message: "The requested formula is not implemented in the QuantiFi SDK.",
          details: { formulaId: descriptor.id },
        });
      }
      return descriptor;
    },
  });
}
