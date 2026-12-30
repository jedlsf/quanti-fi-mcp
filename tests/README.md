# Tests

Vitest is the required runner.

- unit: configuration, application services, security limits, tool registration, MajikMoney/QuantiFi wire adapters, recursive serialization, static executor-registry behavior, and calculation admission.
- contract: verifies the installed QuantiFi 0.2.0 catalogue schema, domain counts, stable IDs, and public lookup behavior.
- integration: exercises the Node HTTP transport, health route, Host/Origin checks and request boundaries.
- security: request limits, rate controls, redaction and hostile payload handling.
- adversarial: malformed payloads, oversized chunked bodies, schema drift, and isolated child-process protocol failures.
- fixtures: deterministic synthetic metadata and non-sensitive fixtures, including bounded worker processes for timeout and IPC tests.

Wire tests cover large Decimal and money values, canonical BigInt strings, date/time validation, affine units, structured JSON, cycles, unknown classes and serialization budgets. The registry tests verify explicit registration and exact lookup only.

Phase 5 calculation tests compare every registered operation directly to its public QuantiFi SDK method. Phase 6 tests separately exercise the process boundary: hard timeout and termination, malformed/extra-field IPC, stable error-code redaction, aggregate output bounds, and concurrency shared between separate calculation-service instances. Do not duplicate QuantiFi formula implementation tests.
