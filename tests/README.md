# Tests

Vitest is the required runner.

- unit: configuration, application services, security limits, tool registration, MajikMoney/QuantiFi wire adapters, recursive serialization, and static executor-registry behavior.
- contract: verifies the installed QuantiFi 0.2.0 catalogue schema, domain counts, stable IDs, and public lookup behavior.
- integration: exercises the Node HTTP transport, health route, Host/Origin checks and request boundaries.
- security: limits, rate controls, redaction and hostile payload handling.
- adversarial: malformed payloads, oversized chunked bodies, schema drift and hostile-input regression cases.
- fixtures: deterministic synthetic metadata and non-sensitive fixtures.

Wire tests cover large Decimal and money values, canonical BigInt strings, date/time validation, affine units, structured JSON, cycles, unknown classes and serialization budgets. The registry tests verify explicit registration and exact lookup only. Phase 4 deliberately registers no production formula executors and exposes no calculation MCP tool.

Future calculation tests must include direct QuantiFi SDK parity for every registered operation. Do not duplicate QuantiFi formula implementation tests.
