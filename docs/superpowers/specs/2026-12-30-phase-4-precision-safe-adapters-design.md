# Phase 4: Precision-Safe Adapters — Design

## Intent

Prepare QuantiFi MCP to carry future calculation inputs and outputs across JSON without silently losing financial precision, date meaning, unit semantics, or type identity. QuantiFi remains the source of numerical and domain behavior; MajikMoney remains the currency-value owner.

## Goals

- Rehydrate and serialize QuantiFi Decimal values using decimal strings only.
- Rehydrate and serialize MajikMoney through its public API using exact integer minor-unit strings and explicit currency codes.
- Encode and decode BigInt as bounded base-10 strings.
- Validate date-only values as calendar dates and date-time values as timezone-qualified ISO 8601 timestamps with millisecond-or-lower precision.
- Reconstruct units and quantities through the public QuantiFi constructors, preserving dimension vectors and Decimal coefficients.
- Serialize bounded plain structured models and JSON primitives recursively.
- Reject unsupported class instances, accessors, cycles, non-finite numbers, undefined values, sparse arrays, and resource-limit violations.
- Establish a static registry that maps explicit formula IDs to typed, input-validating executor wrappers without deriving handlers from catalogue metadata.

## Non-goals

- No calculation MCP tool or calculation service.
- No formula executor registrations in this phase.
- No automatic currency conversion, FX lookup, tax-policy selection, accounting-policy selection, or financial advice.
- No persistence, history, database, or raw-payload logging.
- No reimplementation of QuantiFi or MajikMoney behavior.
- No arbitrary expression evaluation, reflection, dynamic imports, or user-controlled method/property dispatch.

## Approaches considered

1. **Ad-hoc conversion in each MCP tool.** Rejected because it duplicates validation and makes future tools diverge on precision and bounds.
2. **One centralized, explicit adapter boundary.** Selected. Keep money, QuantiFi value hydration, and general JSON serialization in their existing adapter owners. Use public SDK constructors and strict limits, with direct unit tests for each type.
3. **Generic schema-driven class reconstruction.** Rejected for this phase because catalogue descriptors are metadata, not trusted executable constructors; arbitrary recursive reconstruction would make untrusted metadata executable.

## Wire contracts

- Decimal: finite decimal string; never a JSON number.
- MajikMoney: {__type: "MajikMoney", amount: string, currency: string}; amount is integer minor units as returned by MajikMoney.toJSON().
- BigInt: canonical signed base-10 integer string.
- DateOnly: validated YYYY-MM-DD string.
- Date: timezone-qualified ISO 8601 timestamp; precision beyond milliseconds is rejected rather than truncated.
- UnitDefinition: ID, symbol, explicit SI dimension exponents, decimal-string scale and offset, and a verified affine flag.
- Quantity: decimal-string value plus the complete UnitDefinition wire value.
- Structured models: plain JSON-compatible objects and arrays only; no implied class hydration.

## Constraints and security

Use strict TypeScript, exact optional properties, no inferred any, and Vitest. Only the QuantiFi adapter may import QuantiFi. Only the money adapter may import MajikMoney. The serializer must be bounded by depth, node count, collection length, and string length. Numeric text is bounded by the upstream QuantiFi Decimal limit or the local BigInt/money bound. All invalid or unsupported inputs fail with stable QuantiFi MCP errors and without embedding raw financial values in error messages.

The registry accepts only explicitly constructed typed executor wrappers, validates unique non-empty formula IDs, and performs exact Map lookup. It does not auto-populate from the catalogue. This phase does not register an executor or expose execution over MCP.

## Acceptance

Round-trip tests cover each wire type, high-precision decimals, large monetary minor-unit values, negative and zero BigInts, leap dates, timezone offsets, affine units, nested structured models, and hostile boundary inputs. Existing discovery behavior remains unchanged. Full local verification remains the release check before merge.
