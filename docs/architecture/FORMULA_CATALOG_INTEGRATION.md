# Formula Catalogue Integration

## Source of truth

QuantiFi 0.2.0 owns formula identity, domain, description, input/output metadata, semantic types, assumptions, conventions, and implementation/validation status.

The public catalogue contract is exposed by `@thezelijah/quanti-fi/catalog` and reports schema version `1.0.0`.

MCP owns the discovery tools, application port, compatibility gate, wire representation of MCP results, transport, security, error mapping, and serialization. It does not duplicate formula definitions or the formula catalogue.

## Public adapter

Only `src/adapters/quanti-fi/catalog.ts` imports QuantiFi. It consumes the documented catalogue subpath and exposes an application-owned port:

- `getStats()`
- `listDomains()`
- `listFormulaCatalog(options?)`
- `getFormulaDescriptor(formulaId)`
- `searchFormulaCatalog(query, options?)`

The MCP application and transport layers do not import QuantiFi or its internal files. The Commander CLI is not used as a subprocess or runtime integration boundary.

## Compatibility

Startup requires `FORMULA_CATALOG_SCHEMA_VERSION === "1.0.0"`. Any other schema version fails closed with `CATALOG_SCHEMA_INCOMPATIBLE`. An upstream schema change requires a reviewed adapter update and contract tests.

The QuantiFi SDK dependency is pinned exactly to `0.2.0`.

## Discovery policy

- Only `implementationStatus: "implemented"` descriptors are searchable or describable through MCP.
- Planned, in-progress, and deferred descriptors are not surfaced.
- Independent `validationStatus` is preserved exactly. Implemented-but-pending formulas remain visible as metadata, but this does not authorize execution.
- Domain and server-level counts report only implemented/discoverable formulas and their associated operation references.
- Unknown IDs return `FORMULA_NOT_FOUND`; non-implemented descriptors return `FORMULA_NOT_IMPLEMENTED`.
- MCP compatibility metadata (direct, adapter-required, metadata-only, unsupported) is descriptive, not an execution grant.

## Descriptor semantics

Upstream descriptors contain stable formula ID, domain identifier, display name and description, source IDs, implementation and validation status, serializable input/output type descriptions, semantic wire formats, public API references, mapping metadata, compatibility classification, and source location.

Descriptors contain metadata only. They do not serialize executable functions, constructors, class instances, runtime schemas, or dispatch callbacks.

## Execution boundary — future phase

Calculation is not implemented in this release. Before any calculation tool is introduced, add a static typed formula-ID-to-executor registry, formula-specific validators, Decimal/MajikMoney/BigInt/date/unit adapters, explicit policy for implemented-but-unvalidated formulas, result serialization, and direct QuantiFi parity tests.

Never evaluate user code, import user-selected modules, compose method names from prompts, access arbitrary properties, spawn the CLI, or treat an API reference in a descriptor as an executable capability.

## Numeric wire conversions — future phase

- Decimal: decimal string.
- Money: decimal amount string and explicit currency code, reconstructed as MajikMoney.
- BigInt: base-10 string, length checked before parsing.
- Date: explicit ISO date or datetime, validated by the selected method contract.
- Unit quantity: decimal string plus explicit unit ID.
- Collections: bounded length and depth.

## Compatibility maintenance

Pin the SDK version. Every upstream upgrade compares schema version, descriptor types, domain taxonomy, formula IDs and status semantics; updates adapters and contract tests; and documents compatibility notes. Unsupported changes fail closed.
