# Tests

Vitest is the required runner.

- `unit`: deterministic configuration, application, rate-limiter, body-parser and MCP registration tests.
- `contract`: verifies the installed QuantiFi 0.2.0 catalogue schema, domain counts, stable IDs, and public lookup behavior.
- `integration`: exercises the Node HTTP transport, health route, Host/Origin checks and request boundaries.
- `security`: request budgets, rate controls, and redaction.
- `adversarial`: malformed and hostile-input regression cases.
- `fixtures`: deterministic synthetic metadata only.

The discovery phase does not execute financial calculations and therefore does not claim formula parity. Add direct-SDK parity and precision-wire tests with the future explicit executor registry.
