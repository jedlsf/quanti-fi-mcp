import {
  SUPPORTED_CATALOG_SCHEMA_VERSION,
  QUANTIFI_SDK_VERSION,
  SERVER_VERSION,
} from "../../config/version.js";
import { QuantiFiMcpError } from "../../core/errors/quanti-fi-mcp-error.js";
import { unknownFormulaIdMessage } from "./formula-id-suggestions.js";
import type {
  CatalogDomainCategory,
  CatalogFormulaDescriptor,
  CatalogListOptions,
  FormulaCatalogPort,
} from "./catalog-port.js";

/** Upstream implementation states that can be used to filter catalogue discovery. */
export type QuantiFiMcpImplementationStatus = CatalogFormulaDescriptor["implementationStatus"];

/** Upstream validation states that can be used to filter catalogue discovery. */
export type QuantiFiMcpValidationStatus = CatalogFormulaDescriptor["validationStatus"];

/** Aggregate MCP compatibility states that can be used to filter catalogue discovery. */
export type QuantiFiMcpCompatibility = CatalogFormulaDescriptor["mcpCompatibility"];

/** Options for selecting the domain taxonomy exposed to an MCP client. */
export interface ListDomainsInput {
  /** Whether mathematical and shared-foundation domains are included. */
  readonly includeFoundations?: boolean;
  /** Whether cross-cutting capability domains are included. */
  readonly includeTaxCapability?: boolean;
}

/** Filters and pagination for a complete catalogue enumeration. */
export interface ListFormulasInput {
  /** Optional exact domain identifier, such as "accounting" or "pricing". */
  readonly domainId?: string;
  /** Optional exact upstream implementation state; omitted means every state. */
  readonly implementationStatus?: QuantiFiMcpImplementationStatus;
  /** Optional exact independent-validation state. */
  readonly validationStatus?: QuantiFiMcpValidationStatus;
  /** Optional aggregate MCP wire-compatibility state. */
  readonly mcpCompatibility?: QuantiFiMcpCompatibility;
  /** Zero-based result offset. Defaults to 0. */
  readonly offset?: number;
  /** Number of descriptors to return. Defaults to 25 and is capped at 100. */
  readonly limit?: number;
}

/** One bounded page of canonical upstream formula descriptors. */
export interface ListFormulasResult {
  /** Formula descriptors in catalogue order after the requested filters. */
  readonly formulas: readonly CatalogFormulaDescriptor[];
  /** Total number of descriptors matching the filters before pagination. */
  readonly total: number;
  /** Zero-based offset used for this page. */
  readonly offset: number;
  /** Maximum number of descriptors requested for this page. */
  readonly limit: number;
  /** Whether additional matching descriptors remain after this page. */
  readonly hasMore: boolean;
}

/** Search inputs for QuantiFi formula discovery. */
export interface SearchFormulasInput {
  /** Text used to search formula IDs, names, descriptions, domain names, API members, and source IDs. */
  readonly query: string;
  /** Optional exact domain identifier used to narrow catalogue discovery. */
  readonly domainId?: string;
  /** Defaults to implemented; pass another exact status to search other catalogue states. */
  readonly implementationStatus?: QuantiFiMcpImplementationStatus;
  /** Optional exact independent-validation state. */
  readonly validationStatus?: QuantiFiMcpValidationStatus;
  /** Optional aggregate MCP wire-compatibility state. */
  readonly mcpCompatibility?: QuantiFiMcpCompatibility;
}

/** Domain information with complete implementation and validation counts. */
export interface QuantiFiMcpDomainSummary {
  /** Stable identifier assigned by the upstream catalogue. */
  readonly id: string;
  /** Display name of the domain. */
  readonly name: string;
  /** Taxonomy category assigned to the domain. */
  readonly category: CatalogDomainCategory;
  /** Short upstream explanation of the domain. */
  readonly summary: string;
  /** Optional documented package import path associated with the domain. */
  readonly importPath?: string;
  /** Total number of formula descriptors in this domain, across all states. */
  readonly formulaCount: number;
  /** Number of formula descriptors that are implemented and discoverable. */
  readonly discoverableFormulaCount: number;
  /** Number of formulas marked implemented by the upstream catalogue. */
  readonly implementedFormulaCount: number;
  /** Number of formulas whose implementation is in progress. */
  readonly inProgressFormulaCount: number;
  /** Number of formulas marked planned by the upstream catalogue. */
  readonly plannedFormulaCount: number;
  /** Number of formulas explicitly deferred by the upstream catalogue. */
  readonly deferredFormulaCount: number;
  /** Number of formulas marked independently validated upstream. */
  readonly validatedFormulaCount: number;
}

/** MCP capability identifiers advertised by QuantiFi MCP. */
export type QuantiFiMcpCapability =
  | "catalogue.discovery"
  | "formula.metadata"
  | "formula.calculation"
  | "formula.batch_calculation";

/** Describes the runtime and the upstream catalogue contract. */
export interface QuantiFiMcpInfo {
  /** Stable MCP server identifier returned in server information. */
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
  /** Total number of formula descriptors across every upstream implementation state. */
  readonly catalogueFormulaCount: number;
  /** Number of formula descriptors marked implemented by the SDK. */
  readonly implementedFormulaCount: number;
  /** Number of formula descriptors marked independently validated by the SDK. */
  readonly validatedFormulaCount: number;
  /** Number of formula descriptors marked planned by the SDK. */
  readonly plannedFormulaCount: number;
  /** Number of formula descriptors marked deferred by the SDK. */
  readonly deferredFormulaCount: number;
  /** Number of operation descriptors across the complete catalogue. */
  readonly catalogueOperationCount: number;
  /** Number of implemented formula descriptors available for discovery. */
  readonly discoverableFormulaCount: number;
  /** Number of SDK operations attached to implemented formula descriptors. */
  readonly discoverableOperationCount: number;
  /** Number of distinct implemented formula IDs with a registered static executor. */
  readonly executableFormulaCount: number;
  /** Number of SDK operations registered in the static execution allowlist. */
  readonly executableOperationCount: number;
  /** Number of implemented SDK operations not currently registered for execution. */
  readonly nonExecutableImplementedOperationCount: number;
  /** Features currently available in the composed MCP server. */
  readonly capabilities: readonly QuantiFiMcpCapability[];
  /** Whether single and batch calculation execution are available. */
  readonly calculationExecutionAvailable: boolean;
  /** Whether the bounded batch-calculation tool is available. */
  readonly batchCalculationAvailable: boolean;
}

/** Configuration for the discovery service's advertised capabilities. */
export interface CatalogServiceOptions {
  /** True only when the composed MCP server has at least one static executor. */
  readonly calculationExecutionAvailable?: boolean;
  /** Number of distinct formula IDs present in the static executor registry. */
  readonly executableFormulaCount?: number;
  /** Number of operations present in the static executor registry. */
  readonly executableOperationCount?: number;
}

/** Application API for read-only catalogue discovery. */
export interface CatalogService {
  /** Returns server identity, upstream versions, full catalogue counts, and executable coverage. */
  getInfo(): QuantiFiMcpInfo;
  /** Lists domains with total, implemented, in-progress, planned, deferred, and validated counts. */
  listDomains(input?: ListDomainsInput): readonly QuantiFiMcpDomainSummary[];
  /** Enumerates every catalogue state with optional exact filters and bounded pagination. */
  listFormulas(input?: ListFormulasInput): ListFormulasResult;
  /** Searches catalogue descriptors; implemented formulas are the default search scope. */
  searchFormulas(input: SearchFormulasInput): readonly CatalogFormulaDescriptor[];
  /** Returns the canonical descriptor for any known formula ID, including non-implemented entries. */
  describeFormula(formulaId: string): CatalogFormulaDescriptor;
}

/**
 * Validates the upstream schema version once and creates the discovery use cases.
 * An unknown schema fails closed instead of allowing an unreviewed contract change.
 * @param catalog Application-owned port backed by the QuantiFi catalogue.
 * @param options Capability and executor counts from the composed server.
 * @returns Immutable info, domain-list, formula-list, search and exact-description use cases.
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
  const executableFormulaCount = options.executableFormulaCount ?? 0;
  const executableOperationCount = options.executableOperationCount ?? 0;
  assertNonNegativeSafeInteger(executableFormulaCount, "executableFormulaCount");
  assertNonNegativeSafeInteger(executableOperationCount, "executableOperationCount");

  const capabilities: readonly QuantiFiMcpCapability[] = Object.freeze([
    "catalogue.discovery",
    "formula.metadata",
    ...(calculationExecutionAvailable
      ? ["formula.calculation" as const, "formula.batch_calculation" as const]
      : []),
  ]);

  return Object.freeze({
    getInfo: (): QuantiFiMcpInfo => {
      const stats = catalog.getStats();
      const allFormulas = catalog.listFormulaCatalog();
      const implementedFormulas = allFormulas.filter((formula) => formula.implementationStatus === "implemented");
      const implementedOperationCount = implementedFormulas.reduce(
        (total, formula) => total + formula.operations.length,
        0,
      );

      return Object.freeze({
        name: "quanti-fi",
        displayName: "QuantiFi",
        serverVersion: SERVER_VERSION,
        sdkPackage: "@thezelijah/quanti-fi",
        sdkVersion: QUANTIFI_SDK_VERSION,
        catalogueSchemaVersion: catalog.schemaVersion,
        catalogueFormulaCount: stats.formulaCount,
        implementedFormulaCount: stats.implementedFormulaCount,
        validatedFormulaCount: stats.validatedFormulaCount,
        plannedFormulaCount: stats.plannedFormulaCount,
        deferredFormulaCount: stats.deferredFormulaCount,
        catalogueOperationCount: stats.operationCount,
        discoverableFormulaCount: implementedFormulas.length,
        discoverableOperationCount: implementedOperationCount,
        executableFormulaCount,
        executableOperationCount,
        nonExecutableImplementedOperationCount: Math.max(
          0,
          implementedOperationCount - executableOperationCount,
        ),
        capabilities,
        calculationExecutionAvailable,
        batchCalculationAvailable: calculationExecutionAvailable,
      });
    },

    listDomains: (input: ListDomainsInput = {}): readonly QuantiFiMcpDomainSummary[] => {
      const includeFoundations = input.includeFoundations ?? true;
      const includeTaxCapability = input.includeTaxCapability ?? true;
      const allFormulas = catalog.listFormulaCatalog();

      const domains = catalog.listDomains().filter((domain) => {
        const isFoundation = domain.category === "mathematical" || domain.category === "shared-foundation";
        const isTaxCapability = domain.category === "cross-cutting";
        return (includeFoundations || !isFoundation) && (includeTaxCapability || !isTaxCapability);
      });

      return Object.freeze(domains.map((domain) => {
        const formulas = allFormulas.filter((formula) => formula.domainId === domain.id);
        const implementedFormulaCount = formulas.filter(
          (formula) => formula.implementationStatus === "implemented",
        ).length;
        return Object.freeze({
          id: domain.id,
          name: domain.name,
          category: domain.category,
          summary: domain.summary,
          ...(domain.importPath === undefined ? {} : { importPath: domain.importPath }),
          formulaCount: formulas.length,
          discoverableFormulaCount: implementedFormulaCount,
          implementedFormulaCount,
          inProgressFormulaCount: formulas.filter((formula) => formula.implementationStatus === "in-progress").length,
          plannedFormulaCount: formulas.filter((formula) => formula.implementationStatus === "planned").length,
          deferredFormulaCount: formulas.filter((formula) => formula.implementationStatus === "deferred").length,
          validatedFormulaCount: formulas.filter((formula) => formula.validationStatus === "validated").length,
        });
      }));
    },

    listFormulas: (input: ListFormulasInput = {}): ListFormulasResult => {
      const domainId = validateOptionalIdentifier(input.domainId, 64, "domainId");
      const offset = input.offset ?? 0;
      const limit = input.limit ?? 25;
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100_000) {
        throw invalidArgument("offset must be a safe integer between 0 and 100000.");
      }
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw invalidArgument("limit must be a safe integer between 1 and 100.");
      }

      const filters: CatalogListOptions = {
        ...(domainId === undefined ? {} : { domainId }),
        ...(input.implementationStatus === undefined ? {} : { implementationStatus: input.implementationStatus }),
        ...(input.validationStatus === undefined ? {} : { validationStatus: input.validationStatus }),
        ...(input.mcpCompatibility === undefined ? {} : { mcpCompatibility: input.mcpCompatibility }),
      };
      const matching = catalog.listFormulaCatalog(filters);
      const formulas = Object.freeze(matching.slice(offset, offset + limit));

      return Object.freeze({
        formulas,
        total: matching.length,
        offset,
        limit,
        hasMore: offset + formulas.length < matching.length,
      });
    },

    searchFormulas: (input: SearchFormulasInput): readonly CatalogFormulaDescriptor[] => {
      if (typeof input.query !== "string" || input.query.trim().length === 0 || input.query.length > 200) {
        throw invalidArgument("query must contain between 1 and 200 characters.");
      }

      const domainId = validateOptionalIdentifier(input.domainId, 64, "domainId");
      const searchOptions: CatalogListOptions = {
        ...(domainId === undefined ? {} : { domainId }),
        implementationStatus: input.implementationStatus ?? "implemented",
        ...(input.validationStatus === undefined ? {} : { validationStatus: input.validationStatus }),
        ...(input.mcpCompatibility === undefined ? {} : { mcpCompatibility: input.mcpCompatibility }),
      };

      const query = input.query.trim();
      const exactMatches = catalog.searchFormulaCatalog(query, searchOptions);
      if (exactMatches.length > 0) return exactMatches;

      // The upstream catalogue performs literal substring search. If a natural-language
      // phrase has no exact hit, search its distinct terms and merge the matching IDs.
      const terms = [...new Set(query.toLocaleLowerCase("en").match(/[a-z0-9]+/g) ?? [])]
        .filter((term) => term.length >= 2);
      if (terms.length < 2) return exactMatches;

      const matches = new Map<string, CatalogFormulaDescriptor>();
      for (const term of terms) {
        for (const formula of catalog.searchFormulaCatalog(term, searchOptions)) {
          matches.set(formula.id, formula);
        }
      }
      return Object.freeze([...matches.values()]);
    },

    describeFormula: (formulaId: string): CatalogFormulaDescriptor => {
      if (
        typeof formulaId !== "string" ||
        formulaId.trim().length === 0 ||
        formulaId.length > 128 ||
        formulaId.trim() !== formulaId
      ) {
        throw invalidArgument("formulaId must be a trimmed, non-empty string of at most 128 characters.");
      }

      const descriptor = catalog.getFormulaDescriptor(formulaId);
      if (descriptor === undefined) {
        throw new QuantiFiMcpError({
          code: "FORMULA_NOT_FOUND",
          message: unknownFormulaIdMessage(catalog, formulaId),
          details: { formulaId },
        });
      }
      return descriptor;
    },
  });
}

function validateOptionalIdentifier(
  value: string | undefined,
  maximumLength: number,
  label: string,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maximumLength) {
    throw invalidArgument(label + " must contain between 1 and " + maximumLength + " characters when supplied.");
  }
  return value.trim();
}

function assertNonNegativeSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw invalidArgument(label + " must be a non-negative safe integer.");
  }
}

function invalidArgument(message: string): QuantiFiMcpError {
  return new QuantiFiMcpError({ code: "INVALID_ARGUMENT", message });
}
