# Tests

Vitest is the required runner.

- unit: configuration, application services, security limits, tool registration, MajikMoney/QuantiFi wire adapters, recursive serialization, static executor-registry behavior, calculation admission, and structured log records.
- contract: verifies the installed QuantiFi 0.2.0 catalogue schema, domain counts, stable IDs, and public lookup behavior.
- integration: exercises HTTP request boundaries and the full MCP initialize, tools/list, and tools/call JSON-RPC flow over separate stateless HTTP requests.
- security: request limits, rate controls, redaction and hostile payload handling.
- adversarial: malformed payloads, oversized chunked bodies, schema drift, and isolated child-process protocol failures.
- fixtures: deterministic synthetic metadata and non-sensitive fixtures, including bounded worker processes for timeout and IPC tests.
- scripts/mcp-smoke-test.mjs: hosted service probes and end-to-end protocol/calculation smoke test.

Wire tests cover large Decimal and money values, canonical BigInt strings, date/time validation, affine units, structured JSON, cycles, unknown classes and serialization budgets. The registry tests verify explicit registration and exact lookup only.

Phase 5 calculation tests compare every registered operation directly to its public QuantiFi SDK method. Phase 6 tests separately exercise the process boundary: hard timeout and termination, malformed/extra-field IPC, stable error-code redaction, aggregate output bounds, and concurrency shared between separate calculation-service instances.

Phase 7 protocol tests use the actual Streamable HTTP server and official MCP JSON-RPC methods. The test does not treat a successful HTTP response as sufficient: it checks negotiated protocol version, the five registered tools, and structured tool output. Phase 8 smoke tests run against both a local Docker container and a private Cloud Run staging service. The hosted smoke test uses an identity token when needed and includes one isolated BF.RATIO calculation.
