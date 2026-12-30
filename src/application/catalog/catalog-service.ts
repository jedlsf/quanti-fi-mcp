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
  /** Whether mathematical and shared-foundation domains are included. */
  readonly includeFoundations?: boolean;
  /** Whether cross-cutting capability domains are included. */
  readonly includeTaxCapability?: boolean;
}

/** Search inputs for implemented QuantiFi formula discovery. */
export interface SearchFormulasInput {
  /** Text used to search formula names, descriptions, and catalogue metadata. */
  readonly query: string;
  /** Optional exact domain identifier used to narrow catalogue discovery. */
  readonly domainId?: string;
}

/** Domain information limited to formulas eligible for metadata discovery. */
export interface QuantiFiMcpDomainSummary {
  /** Stable identifier assigned by the upstream catalogue. */
  readonly id: string;
  /** MCP server name reported in server information. */
  readonly name: string;
  /** Describes the category value used by QuantiFiMcpDomainSummary. */
  readonly category: CatalogDomainCategory;
  /** Short upstream explanation of the domain. */
  readonly summary: string;
  /** Exact public package import path for the trusted SDK operation. */
  readonly importPath?: string;
  /** Number of implemented formulas exposed for discovery in this domain. */
  readonly discoverableFormulaCount: number;
  /** Number of formulas marked independently validated upstream. */
  readonly validatedFormulaCount: number;
}

/** MCP capability identifiers advertised by QuantiFi MCP. */
export type QuantiFiMcpCapability =
  | "catalogue.discovery"
  | "formula.metadata"
  | "formula.calculation";

/** Describes the runtime and the upstream catalogue contract. */
export interface QuantiFiMcpInfo {
  /** MCP server name reported in server information. */
  readonly name: "quanti-fi";
  /** Human-readable server name. */
  readonly displayName: "QuantiFi";
  /** Version of this MCP server implementation. */
  readonly serverVersion: string;
  /** Package name of the upstream QuantiFi SDK. */
  readonly sdkPackage: "@thezelijah/quanti-fi";
  /** Installed QuantiFi SDK version reported by this server. */
  readonly sdkVersion: string;
  /** Version of the upstream catalogue schema. */
  readonly catalogueSchemaVersion: string;
  /** Number of implemented formulas exposed for discovery in this domain. */
  readonly discoverableFormulaCount: number;
  /** Number of operations associated with discoverable formula descriptors. */
  readonly discoverableOperationCount: number;
  /** Features currently available in the composed MCP server. */
  readonly capabilities: readonly QuantiFiMcpCapability[];
  /** Whether calculation execution is available in the composed server. */
  readonly calculationExecutionAvailable: boolean;
}

/** Configuration for the discovery service's advertised capabilities. */
export interface CatalogServiceOptions {
  /** True only when the composed MCP server has at least one static executor. */
  readonly calculationExecutionAvailable?: boolean;
}

/** Application API for read-only catalogue discovery. */
export interface CatalogService {
  /** Returns server identity, upstream versions, counts, and active capabilities. */
  getInfo(): QuantiFiMcpInfo;
  /** Lists the selected upstream domains and discoverable formula counts. */
  listDomains(input?: ListDomainsInput): readonly QuantiFiMcpDomainSummary[];
  /** Searches implemented formula descriptors using the supplied query. */
  searchFormulas(input: SearchFormulasInput): readonly CatalogFormulaDescriptor[];
  /** Returns the canonical descriptor for one implemented formula ID. */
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
