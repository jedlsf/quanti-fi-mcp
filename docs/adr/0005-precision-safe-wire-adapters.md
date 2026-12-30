# ADR 0005: Precision-Safe Wire Adapters

- Status: Accepted
- Date: 2026-12-30
- Decision owners: QuantiFi MCP maintainers

## Context

MCP tool payloads are JSON, while QuantiFi and MajikMoney expose runtime values whose semantics are not preserved by generic JSON coercion. Decimal and money values must not pass through JavaScript number. BigInt, date-only values, date-times, units and quantities also require explicit wire contracts. An unknown class instance or custom toJSON method must not be invoked implicitly at a trust boundary.

The QuantiFi SDK already owns its Decimal context, date parsing and unit constructors. MajikMoney owns currency-aware minor-unit amounts and supported currency definitions. The MCP service should adapt those public APIs rather than reimplement them.

## Decision

1. QuantiFi Decimal crosses the wire only as a finite decimal string and is reconstructed through the public QuantiFi numeric API.
2. MajikMoney crosses the wire as a type marker, canonical integer minor-unit string, and explicit supported ISO 4217 currency code. It is reconstructed through MajikMoney.parseFromJSON().
3. BigInt crosses as a bounded canonical signed base-10 string.
4. DateOnly is a validated YYYY-MM-DD calendar string. Date-time values require a timezone-qualified ISO 8601 string; precision finer than JavaScript Date milliseconds is rejected.
5. Unit definitions carry explicit SI dimensions and decimal-string scale and offset coefficients. The affine flag is checked against the offset. Quantities carry a decimal-string value and their complete unit definition. Reconstruction uses createUnit() and createQuantity().
6. Structured forecast, assumption and scenario values are serialized as plain JSON objects and are not reconstructed into inferred runtime classes.
7. General serialization accepts only JSON primitives, dense arrays, plain records, QuantiFi Decimal, MajikMoney, BigInt and Date. It rejects non-finite or negative-zero numbers, undefined, functions, symbols, sparse arrays, accessor properties, cyclic references and unsupported class instances.
8. Serialization is bounded to depth 32, 10,000 visited nodes, 1,000 entries per collection, and 65,536 characters per general string. Decimal, money and BigInt numeric text is bounded to 1,024 characters.
9. A static registry stores only explicit typed executor wrappers, performs exact formula-ID lookup, and rejects duplicate IDs. It is empty by default and is not generated from catalogue metadata.
10. This decision does not enable any calculation MCP tool or register any production formula executor.

## Consequences

- Future calculation handlers share one tested conversion boundary.
- The QuantiFi adapter is the sole QuantiFi import boundary; the money adapter is the sole MajikMoney import boundary.
- Serialization failures are explicit and typed instead of silently coercing values.
- Phase 5 still needs formula-specific input validators, reviewed executor registrations, direct-SDK parity tests, policy for implemented-but-unvalidated formulas, and an MCP calculation tool.
- No currency conversion, FX rate, tax rule, jurisdiction, accounting policy or other financial assumption is inferred.
