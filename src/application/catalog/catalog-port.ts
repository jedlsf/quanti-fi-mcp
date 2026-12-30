/** Catalogue domain categories owned by the upstream QuantiFi taxonomy. */
export type CatalogDomainCategory = "financial" | "mathematical" | "shared-foundation" | "cross-cutting";

/** Upstream formula implementation state. */
export type CatalogImplementationStatus = "planned" | "in-progress" | "implemented" | "deferred";

/** Upstream formula validation state, separate from implementation state. */
export type CatalogValidationStatus = "pending" | "validated" | "not-applicable";

/** JSON wire type described by an upstream formula input or output. */
export type CatalogWireType = "string" | "number" | "boolean" | "null" | "object" | "array" | "union" | "unknown";

/** Semantic wire encoding for special runtime values. */
export type CatalogWireFormat =
  | "decimal-string"
  | "money"
  | "bigint-string"
  | "iso-date"
  | "iso-datetime"
  | "string-enum"
  | "number-enum";

/** Recursive wire-type metadata for one input or output. */
export interface CatalogTypeDescriptor {
  readonly wireType: CatalogWireType;
  readonly format?: CatalogWireFormat;
  readonly typeName: string;
  readonly description?: string;
  readonly enumValues?: readonly (string | number | boolean)[];
  readonly alternatives?: readonly CatalogTypeDescriptor[];
  readonly items?: CatalogTypeDescriptor;
  readonly properties?: readonly CatalogPropertyDescriptor[];
  readonly mcpSerializable: boolean;
  readonly limitation?: string;
}

/** One named field in a structured wire type. */
export interface CatalogPropertyDescriptor {
  readonly name: string;
  readonly optional: boolean;
  readonly type: CatalogTypeDescriptor;
}

/** One public function or method parameter. */
export interface CatalogParameterDescriptor {
  readonly name: string;
  readonly optional: boolean;
  readonly rest: boolean;
  readonly description?: string;
  readonly type: CatalogTypeDescriptor;
}

/** Public SDK export reference for an operation. */
export interface CatalogPublicApiReference {
  readonly importPath: string;
  readonly exportName: string;
  readonly memberName: string;
  readonly memberKind: "function" | "static-method" | "instance-method" | "constant" | "unknown";
  readonly sourcePath?: string;
}

/** Metadata for one public SDK operation associated with a formula. */
export interface CatalogOperationDescriptor {
  readonly formulaId: string;
  readonly operationId: string;
  readonly name: string;
  readonly publicApi: CatalogPublicApiReference;
  readonly parameters: readonly CatalogParameterDescriptor[];
  readonly returns: CatalogTypeDescriptor;
  readonly mcpCompatibility: "direct" | "adapter-required" | "metadata-only" | "unsupported";
  readonly mapping: "exact" | "family" | "unresolved";
  readonly limitations: readonly string[];
}

/** Canonical upstream metadata for one stable formula ID. */
export interface CatalogFormulaDescriptor {
  readonly id: string;
  readonly domainId: string;
  readonly domainName: string;
  readonly domainCategory: CatalogDomainCategory;
  readonly name: string;
  readonly description: string;
  readonly sourceIds: readonly string[];
  readonly implementationStatus: CatalogImplementationStatus;
  readonly validationStatus: CatalogValidationStatus;
  readonly mcpCompatibility: "direct" | "partial" | "adapter-required" | "unsupported";
  readonly operations: readonly CatalogOperationDescriptor[];
  readonly source: {
    readonly path: string;
    readonly line: number;
  };
}

/** Canonical domain taxonomy item and upstream aggregate counts. */
export interface CatalogDomainSummary {
  readonly id: string;
  readonly name: string;
  readonly category: CatalogDomainCategory;
  readonly summary: string;
  readonly importPath?: string;
  readonly formulaCount: number;
  readonly implementedFormulaCount: number;
  readonly validatedFormulaCount: number;
}

/** Aggregate statistics from the upstream immutable catalogue. */
export interface CatalogStats {
  readonly schemaVersion: string;
  readonly formulaCount: number;
  readonly implementedFormulaCount: number;
  readonly validatedFormulaCount: number;
  readonly plannedFormulaCount: number;
  readonly deferredFormulaCount: number;
  readonly operationCount: number;
  readonly directOperationCount: number;
  readonly adapterRequiredOperationCount: number;
}

/** Supported exact-match filters for upstream formula discovery. */
export interface CatalogListOptions {
  readonly domainId?: string;
  readonly implementationStatus?: CatalogImplementationStatus;
  readonly validationStatus?: CatalogValidationStatus;
  readonly mcpCompatibility?: CatalogFormulaDescriptor["mcpCompatibility"];
}

/**
 * Application-facing port for QuantiFi catalogue metadata.
 * Implementations must preserve upstream values and must not synthesize descriptors.
 */
export interface FormulaCatalogPort {
  readonly schemaVersion: string;
  getStats(): CatalogStats;
  listDomains(): readonly CatalogDomainSummary[];
  listFormulaCatalog(options?: CatalogListOptions): readonly CatalogFormulaDescriptor[];
  getFormulaDescriptor(formulaId: string): CatalogFormulaDescriptor | undefined;
  searchFormulaCatalog(query: string, options?: CatalogListOptions): readonly CatalogFormulaDescriptor[];
}
