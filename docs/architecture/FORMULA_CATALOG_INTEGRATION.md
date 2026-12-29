# Formula Catalogue Integration

## Source of truth

QuantiFi owns formula identity, domain, description, input/output metadata, semantic types, assumptions, conventions and implementation/validation status.

MCP owns tool schemas, wire conversion, a static executor registry, transport, security, error mapping and serialization. It must not duplicate formula definitions.

## Current prerequisite

The reviewed published QuantiFi package version is 0.1.0. Its public API reference documents the QuantiFi façade and individual domain/foundation subpaths, but does not document a machine-readable catalogue entrypoint.

A separate upstream QuantiFi PR must introduce a tested, documented and exported formula-catalogue API before live discovery and calculation tools are implemented.

Until that API exists, do not scrape Markdown at runtime, infer method signatures, dispatch by reflection or arbitrary property paths, or guess execution behavior. Formula execution remains unavailable.

## Proposed descriptor fields

The final contract is owned by QuantiFi. The conceptual minimum includes stable formula ID, domain identifier, display name and summary, implementation and validation status, serializable input/output metadata, semantic types, bounds, assumptions, conventions, public SDK method reference, documentation pointer and catalogue schema version.

Descriptors must not serialize executable functions, constructors, class instances or runtime schema objects.

## Status policy

Implemented means code, JSDoc, tests and public export exist. Validated means independent reference and invariant tests have been reviewed. Planned, in-progress and deferred items are never executable.

## Explicit executor registry

Formula IDs resolve through a static typed mapping. Never evaluate user code, import user-selected modules, compose method names from prompts or access arbitrary object properties. The registry connects upstream IDs to public SDK methods; it is not a second formula catalogue.

## Wire conversions

- Decimal: decimal string.
- Money: decimal amount string and explicit currency code, reconstructed as MajikMoney.
- BigInt: base-10 string, length checked before parsing.
- Date: explicit ISO date, validated by the selected method contract.
- Unit quantity: decimal string plus explicit unit ID.
- Collections: bounded length and depth.

## Compatibility

Pin the SDK version. Every update compares catalogue schema and formula IDs, identifies changes, updates static adapters, runs parity/contract tests and documents compatibility notes. Missing IDs or unsupported statuses fail closed.
