# Testing Strategy

Vitest is the required runner for unit, integration, contract, security and adversarial test suites. Tests use TypeScript and the Node environment.

## Layers

| Layer | Path | Purpose |
|---|---|---|
| Unit | tests/unit | Config, errors, validators, mappers and serializers. |
| Integration | tests/integration | Application services connected to pinned QuantiFi package. |
| Contract | tests/contract | MCP schemas, structured results and upstream catalogue compatibility. |
| Security | tests/security | Request limits, rate limiting, redaction and transport guards. |
| Adversarial | tests/adversarial | Malformed payloads, formula routing and hostile input regression. |
| Fixtures | tests/fixtures | Deterministic synthetic and non-sensitive fixtures. |

## Commands

npm test runs unit tests. npm run test:watch starts the local test loop. npm run typecheck runs strict TS checks. npm run build compiles. npm run check runs typecheck, tests and build.

## Standards

Use Vitest describe, it and expect. Keep tests deterministic and offline at unit level. Use decimal strings for financial values. Assert stable error codes and serialized shapes. Do not duplicate QuantiFi formula tests; verify adapter contracts and parity instead. Every bug fix adds a regression test.

## Formula adapter coverage

Each adapter needs successful parity with direct public SDK invocation, required-input and unknown-field rejection tests, decimal round-trip, MajikMoney currency tests where relevant, BigInt and collection bounds where applicable, QuantiFi error mapping, and status/allowlist rejection.

## Catalogue consistency

Tests fail when an executable formula lacks an executor, an executor points to a missing formula, IDs are duplicated, field types are unsupported or a planned/deferred formula becomes executable.

## Security coverage

Oversized bodies are rejected before parsing; depth and collection bounds run predictably; large decimal and BigInt strings are rejected before conversion; property names cannot select code; rate limits and deadlines hold; logs and public errors do not leak payloads.

Coverage thresholds are added when executable modules exist. Do not set artificial thresholds against placeholder folders.
