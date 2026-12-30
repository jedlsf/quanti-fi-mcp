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
  /** JSON value shape used to represent this type across MCP. */
  readonly wireType: CatalogWireType;
  /** Optional semantic encoding used when the value is transferred as JSON. */
  readonly format?: CatalogWireFormat;
  /** Human-readable upstream type name. */
  readonly typeName: string;
  /** Explanation copied from the upstream catalogue when available. */
  readonly description?: string;
  /** Allowed literal values when the type is represented as an enumeration. */
  readonly enumValues?: readonly (string | number | boolean)[];
  /** Possible member types when the value is a union. */
  readonly alternatives?: readonly CatalogTypeDescriptor[];
  /** Type description for each array element. */
  readonly items?: CatalogTypeDescriptor;
  /** Named fields when the value is represented as an object. */
  readonly properties?: readonly CatalogPropertyDescriptor[];
  /** Whether this type can be represented by the current MCP wire adapters. */
  readonly mcpSerializable: boolean;
  /** Upstream limitation that prevents or narrows direct MCP serialization. */
  readonly limitation?: string;
}

/** One named field in a structured wire type. */
export interface CatalogPropertyDescriptor {
  /** Name of the property in the structured SDK value. */
  readonly name: string;
  /** Whether the property may be omitted from the structured value. */
  readonly optional: boolean;
  /** Wire type descriptor for this field or parameter. */
  readonly type: CatalogTypeDescriptor;
}

/** One public function or method parameter. */
export interface CatalogParameterDescriptor {
  /** Parameter name in the upstream public SDK operation signature. */
  readonly name: string;
  /** Whether the parameter may be omitted when calling the operation. */
  readonly optional: boolean;
  /** Whether the parameter accepts the remaining arguments. */
  readonly rest: boolean;
  /** Explanation copied from the upstream catalogue when available. */
  readonly description?: string;
  /** Wire type descriptor for this field or parameter. */
  readonly type: CatalogTypeDescriptor;
}

/** Public SDK export reference for an operation. */
export interface CatalogPublicApiReference {
  /** Exact public package import path for the trusted SDK operation. */
  readonly importPath: string;
  /** Name of the public SDK export containing the selected member. */
  readonly exportName: string;
  /** Exact public function or method name invoked by the executor. */
  readonly memberName: string;
  /** Whether the public operation is a function or static method. */
  readonly memberKind: "function" | "static-method" | "instance-method" | "constant" | "unknown";
  /** Optional upstream source-file location for traceability. */
  readonly sourcePath?: string;
}

/** Metadata for one public SDK operation associated with a formula. */
export interface CatalogOperationDescriptor {
  /** Stable formula identifier associated with this SDK operation. */
  readonly formulaId: string;
  /** Stable identifier for the SDK operation associated with this formula. */
  readonly operationId: string;
  /** Display name of the SDK operation associated with the formula. */
  readonly name: string;
  /** Public SDK operation identity and import location. */
  readonly publicApi: CatalogPublicApiReference;
  /** Ordered parameter descriptions for the SDK operation. */
  readonly parameters: readonly CatalogParameterDescriptor[];
  /** Wire type description for the operation result. */
  readonly returns: CatalogTypeDescriptor;
  /** Upstream compatibility assessment for this specific operation. */
  readonly mcpCompatibility: "direct" | "adapter-required" | "metadata-only" | "unsupported";
  /** How closely the operation maps to the formula descriptor. */
  readonly mapping: "exact" | "family" | "unresolved";
  /** Known constraints recorded by the upstream catalogue. */
  readonly limitations: readonly string[];
}

/** Canonical upstream metadata for one stable formula ID. */
export interface CatalogFormulaDescriptor {
  /** Stable formula identifier assigned by the upstream catalogue. */
  readonly id: string;
  /** Identifier of the domain that contains this formula. */
  readonly domainId: string;
  /** Display name of the formula's upstream domain. */
  readonly domainName: string;
  /** Category assigned by the upstream domain taxonomy. */
  readonly domainCategory: CatalogDomainCategory;
  /** Display name of the formula. */
  readonly name: string;
  /** Explanation copied from the upstream catalogue when available. */
  readonly description: string;
  /** Upstream source identifiers associated with the formula. */
  readonly sourceIds: readonly string[];
  /** Implementation state reported by the upstream catalogue. */
  readonly implementationStatus: CatalogImplementationStatus;
  /** Independent validation state reported by the upstream catalogue. */
  readonly validationStatus: CatalogValidationStatus;
  /** Overall MCP compatibility assessment for the formula. */
  readonly mcpCompatibility: "direct" | "partial" | "adapter-required" | "unsupported";
  /** Public SDK operations associated with the formula descriptor. */
  readonly operations: readonly CatalogOperationDescriptor[];
  /** Upstream source location for the descriptor. */
  readonly source: {
    /** Describes the path value used by CatalogFormulaDescriptor. */
    readonly path: string;
    /** One-based source line recorded by the upstream catalogue. */
    readonly line: number;
  };
}

/** Canonical domain taxonomy item and upstream aggregate counts. */
export interface CatalogDomainSummary {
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
  /** Total number of formula descriptors in this domain. */
  readonly formulaCount: number;
  /** Number of formulas marked implemented by the upstream catalogue. */
  readonly implementedFormulaCount: number;
  /** Number of formulas marked independently validated upstream. */
  readonly validatedFormulaCount: number;
}

/** Aggregate statistics from the upstream immutable catalogue. */
export interface CatalogStats {
  /** Version of the upstream catalogue contract supplied by QuantiFi. */
  readonly schemaVersion: string;
  /** Total number of formula descriptors in the catalogue. */
  readonly formulaCount: number;
  /** Number of formulas marked implemented by the upstream catalogue. */
  readonly implementedFormulaCount: number;
  /** Number of formulas marked independently validated upstream. */
  readonly validatedFormulaCount: number;
  /** Number of descriptors marked planned. */
  readonly plannedFormulaCount: number;
  /** Number of descriptors marked deferred. */
  readonly deferredFormulaCount: number;
  /** Total number of SDK operations described by the catalogue. */
  readonly operationCount: number;
  /** Number of operations marked directly MCP-compatible. */
  readonly directOperationCount: number;
  /** Number of operations that require additional wire adapters. */
  readonly adapterRequiredOperationCount: number;
}

/** Supported exact-match filters for upstream formula discovery. */
export interface CatalogListOptions {
  /** Optional exact domain identifier used to narrow catalogue discovery. */
  readonly domainId?: string;
  /** Optional upstream implementation state filter. */
  readonly implementationStatus?: CatalogImplementationStatus;
  /** Optional upstream validation state filter. */
  readonly validationStatus?: CatalogValidationStatus;
  /** Optional MCP compatibility filter. */
  readonly mcpCompatibility?: CatalogFormulaDescriptor["mcpCompatibility"];
}

/**
 * Application-facing port for QuantiFi catalogue metadata.
 * Implementations must preserve upstream values and must not synthesize descriptors.
 */
export interface FormulaCatalogPort {
  /** Version of the upstream catalogue contract supplied by QuantiFi. */
  readonly schemaVersion: string;
  /** Returns aggregate counts and the schema version of the source catalogue. */
  getStats(): CatalogStats;
  /** Lists the selected upstream domains and discoverable formula counts. */
  listDomains(): readonly CatalogDomainSummary[];
  /** Returns catalogue descriptors matching the optional filters. */
  listFormulaCatalog(options?: CatalogListOptions): readonly CatalogFormulaDescriptor[];
  /** Looks up a descriptor by its exact stable formula ID. */
  getFormulaDescriptor(formulaId: string): CatalogFormulaDescriptor | undefined;
  /** Searches the catalogue by text and optional exact filters. */
  searchFormulaCatalog(query: string, options?: CatalogListOptions): readonly CatalogFormulaDescriptor[];
}
