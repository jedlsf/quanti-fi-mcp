# Tests

Vitest is the required runner. Unit tests cover isolated modules; integration tests cover QuantiFi adapters and application services; contract tests cover MCP schemas and upstream catalogue compatibility; security tests cover budgets and redaction; adversarial tests cover hostile payloads; fixtures contain deterministic synthetic data only.

Unit tests must not make network calls.
