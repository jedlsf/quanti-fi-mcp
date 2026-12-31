import { z } from "zod";
import type {
  CatalogPropertyDescriptor,
  CatalogTypeDescriptor,
} from "../../application/catalog/catalog-port.js";

const implementationStatusSchema = z.enum([
  "planned",
  "in-progress",
  "implemented",
  "deferred",
]);
const validationStatusSchema = z.enum([
  "pending",
  "validated",
  "not-applicable",
]);
const compatibilitySchema = z.enum([
  "direct",
  "partial",
  "adapter-required",
  "unsupported",
]);
const operationCompatibilitySchema = z.enum([
  "direct",
  "adapter-required",
  "metadata-only",
  "unsupported",
]);
const memberKindSchema = z.enum([
  "function",
  "static-method",
  "instance-method",
  "constant",
  "unknown",
]);

/** Recursive wire-type schema mirroring the SDK's published descriptor contract. */
const catalogTypeDescriptorSchema: z.ZodType<CatalogTypeDescriptor> = z.lazy(() =>
  z.object({
    wireType: z.enum(["string", "number", "boolean", "null", "object", "array", "union", "unknown"])
      .describe("JSON value shape used to represent the SDK value over MCP."),
    format: z.enum([
      "decimal-string",
      "money",
      "bigint-string",
      "iso-date",
      "iso-datetime",
      "string-enum",
      "number-enum",
    ]).optional().describe("Semantic encoding used when the value is transferred as JSON."),
    typeName: z.string().describe("Human-readable upstream SDK type name."),
    description: z.string().optional().describe("Upstream explanation of the value type, when available."),
    enumValues: z.array(z.union([z.string(), z.number(), z.boolean()])).optional()
      .describe("Permitted literal values for an enum wire representation."),
    alternatives: z.array(catalogTypeDescriptorSchema).optional()
      .describe("Recursive member types when the SDK value is represented as a union."),
    items: catalogTypeDescriptorSchema.optional()
      .describe("Recursive element type when the SDK value is represented as an array."),
    properties: z.array(z.lazy(() => catalogPropertyDescriptorSchema)).optional()
      .describe("Named recursive fields when the SDK value is represented as an object."),
    mcpSerializable: z.boolean().describe("Whether the current MCP wire adapters can represent this type losslessly."),
    limitation: z.string().optional().describe("Upstream restriction that prevents or narrows direct serialization."),
  }).passthrough()
);

const catalogPropertyDescriptorSchema: z.ZodType<CatalogPropertyDescriptor> = z.object({
  name: z.string().describe("Exact property name in the SDK structured value."),
  optional: z.boolean().describe("Whether the structured property may be omitted."),
  type: catalogTypeDescriptorSchema.describe("Recursive type descriptor for this property."),
}).passthrough();

/**
 * The output schema mirrors the stable formula/operation envelope and keeps
 * SDK-owned recursive wire types extensible without losing nested semantics.
 */
const catalogParameterDescriptorSchema = z.object({
  name: z.string().describe("Exact SDK parameter name; use this name as the key in the calculator inputs object."),
  optional: z.boolean().describe("Whether the SDK operation permits this parameter to be omitted."),
  rest: z.boolean().describe("Whether this is a variadic parameter; pass its values as an array."),
  description: z.string().optional().describe("Upstream SDK parameter documentation, when available."),
  type: catalogTypeDescriptorSchema,
});

const catalogOperationDescriptorSchema = z.object({
  formulaId: z.string().describe("Stable formula ID that owns this operation."),
  operationId: z.string().describe("Exact stable operation ID; required for formulas with multiple executable operations."),
  name: z.string().describe("Human-readable SDK operation name."),
  publicApi: z.object({
    importPath: z.string().describe("Published QuantiFi package import path."),
    exportName: z.string().describe("Public SDK export containing the operation."),
    memberName: z.string().describe("Exact public function or static method name."),
    memberKind: memberKindSchema.describe("Declaration kind of the public SDK member."),
    sourcePath: z.string().optional().describe("Upstream source-file location when supplied by the catalogue."),
  }).describe("Static public API identity used to audit the generated executor binding."),
  parameters: z.array(catalogParameterDescriptorSchema).describe("Ordered SDK parameter contract and lossless wire types."),
  returns: catalogTypeDescriptorSchema.describe("SDK return type and its catalogue wire representation."),
  mcpCompatibility: operationCompatibilitySchema.describe("Whether this operation is directly representable, needs an adapter, is metadata-only, or is unsupported."),
  mapping: z.enum(["exact", "family", "unresolved"]).describe("How precisely the formula ID maps to this SDK operation."),
  limitations: z.array(z.string()).describe("Known constraints on adapting or executing this operation over MCP."),
});

export const catalogFormulaDescriptorOutputSchema = z.object({
  id: z.string().describe("Stable QuantiFi formula ID."),
  domainId: z.string().describe("Stable ID of the formula's owning SDK domain."),
  domainName: z.string().describe("Human-readable name of the owning domain."),
  domainCategory: z.enum(["financial", "mathematical", "shared-foundation", "cross-cutting"])
    .describe("Taxonomy category of the owning domain."),
  name: z.string().describe("Human-readable formula name."),
  description: z.string().describe("Upstream formula purpose, definition, or convention."),
  sourceIds: z.array(z.string()).describe("Research source-register identifiers associated with the formula."),
  implementationStatus: implementationStatusSchema.describe("Upstream implementation state; implemented does not imply independently validated."),
  validationStatus: validationStatusSchema.describe("Independent validation state reported by the SDK."),
  mcpCompatibility: compatibilitySchema.describe("Aggregate wire-compatibility assessment for this formula's operations."),
  operations: z.array(catalogOperationDescriptorSchema).describe("SDK operations associated with the formula ID, including exact IDs and parameter/return contracts."),
  source: z.object({
    path: z.string().describe("Upstream catalogue source document path."),
    line: z.number().int().describe("One-based source line for the descriptor."),
  }).describe("Traceability to the human-maintained upstream formula catalogue."),
}).describe("Canonical QuantiFi formula descriptor. This is metadata; it does not guarantee the MCP has approved a callable executor.");

export const catalogDomainSummaryOutputSchema = z.object({
  id: z.string().describe("Stable domain ID used by formula filters."),
  name: z.string().describe("Human-readable domain name."),
  category: z.enum(["financial", "mathematical", "shared-foundation", "cross-cutting"])
    .describe("Domain classification."),
  summary: z.string().describe("Scope summary from the SDK domain taxonomy."),
  importPath: z.string().optional().describe("Public SDK import path for this domain."),
  formulaCount: z.number().int().describe("Total descriptors in every implementation state."),
  discoverableFormulaCount: z.number().int().describe("Implemented formula descriptors available for discovery."),
  implementedFormulaCount: z.number().int().describe("Descriptors marked implemented by the SDK."),
  inProgressFormulaCount: z.number().int().describe("Descriptors marked in-progress by the SDK."),
  plannedFormulaCount: z.number().int().describe("Descriptors marked planned by the SDK."),
  deferredFormulaCount: z.number().int().describe("Descriptors marked deferred by the SDK."),
  validatedFormulaCount: z.number().int().describe("Descriptors marked independently validated by the SDK."),
}).describe("One QuantiFi domain with formula counts split by implementation and validation state.");

export const quantiFiInfoOutputSchema = z.object({
  name: z.literal("quanti-fi"),
  displayName: z.literal("QuantiFi"),
  serverVersion: z.string(),
  sdkPackage: z.literal("@thezelijah/quanti-fi"),
  sdkVersion: z.string(),
  catalogueSchemaVersion: z.string(),
  catalogueFormulaCount: z.number().int().describe("All formula descriptors across every domain and implementation state."),
  implementedFormulaCount: z.number().int(),
  validatedFormulaCount: z.number().int(),
  plannedFormulaCount: z.number().int(),
  deferredFormulaCount: z.number().int(),
  catalogueOperationCount: z.number().int().describe("All operation descriptors in the SDK catalogue."),
  discoverableFormulaCount: z.number().int().describe("Formula descriptors marked implemented."),
  discoverableOperationCount: z.number().int().describe("Operations associated with implemented formula descriptors."),
  executableFormulaCount: z.number().int().describe("Distinct formula IDs represented in the MCP static executor registry."),
  executableOperationCount: z.number().int().describe("Operations in the MCP static executor registry."),
  nonExecutableImplementedOperationCount: z.number().int().describe("Implemented SDK operations not registered for MCP execution."),
  capabilities: z.array(z.enum([
    "catalogue.discovery",
    "formula.metadata",
    "formula.calculation",
    "formula.batch_calculation",
  ])).describe("Capabilities actually advertised by the composed server."),
  calculationExecutionAvailable: z.boolean(),
  batchCalculationAvailable: z.boolean(),
}).describe("Server, SDK and catalogue versions with separate discovery and callable-execution coverage.");

export const calculationResultOutputSchema = z.object({
  formulaId: z.string(),
  formulaName: z.string(),
  operationId: z.string(),
  operationName: z.string(),
  validationStatus: validationStatusSchema,
  validationNotice: z.string().optional().describe("Present when independent validation remains pending."),
  result: z.unknown().describe("JSON-safe SDK result. Decimal and BigInt values use lossless string encodings."),
}).describe("Successful single-calculation result preserving the upstream validation state.");

export const singleCalculationOutputSchema = calculationResultOutputSchema;

export const batchCalculationOutputSchema = z.object({
  count: z.number().int().describe("Number of calculation requests processed."),
  succeeded: z.number().int().describe("Number of successful calculations."),
  failed: z.number().int().describe("Number of failed calculations."),
  results: z.array(z.discriminatedUnion("ok", [
    z.object({
      index: z.number().int().describe("Zero-based position in the submitted calculations array."),
      ok: z.literal(true),
      result: calculationResultOutputSchema,
    }),
    z.object({
      index: z.number().int().describe("Zero-based position in the submitted calculations array."),
      ok: z.literal(false),
      error: z.object({
        code: z.string().describe("Stable public QuantiFi MCP error code."),
        message: z.string().describe("Controlled error message without internal stack or worker details."),
      }),
    }),
  ])).describe("Per-item results in input order. A failed item does not cancel subsequent calculations."),
}).describe("Bounded batch summary. Items execute sequentially and are independent; this is not a transaction or dependency graph.");
