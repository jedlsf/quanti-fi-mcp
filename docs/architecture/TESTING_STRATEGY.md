# Testing Strategy

Vitest is the required runner for unit, integration, contract, security and adversarial test suites. Tests use TypeScript and the Node environment.

## Layers

| Layer | Path | Purpose |
|---|---|---|
| Unit | tests/unit | Configuration, application catalogue behavior, security limits, tool registration, precision-safe value adapters, recursive serialization, and executor-registry behavior. |
| Integration | tests/integration | Node HTTP transport, health route, Host/Origin rejection, and HTTP body controls. |
| Contract | tests/contract | Public QuantiFi 0.2.0 catalogue schema, package-version alignment, domain counts, stable IDs, and descriptor lookup. |
| Security | tests/security | Request limits, rate limiting, redaction and transport guards. |
| Adversarial | tests/adversarial | Malformed payloads, oversized chunked bodies, schema drift and hostile input regression. |
| Fixtures | tests/fixtures | Deterministic synthetic and non-sensitive fixtures. |

## Commands

```sh
npm run typecheck
npm test
npm run build
npm run check
```

`npm run typecheck` checks production source and test TypeScript separately. `npm run check` runs typecheck, the complete Vitest suite and build.

## Discovery contract coverage

- Unsupported catalogue schema prevents service construction.
- Server info reports the exact SDK/catalogue versions and calculation execution as unavailable.
- Domain filters and implemented-only counts do not expose non-implemented formula entries.
- Formula search uses upstream metadata and restricts results to implementation status implemented.
- Exact lookup returns only implemented descriptors; unknown and non-implemented IDs return stable errors.
- Adapter tests verify the actual published catalogue API and domain/count consistency.
- A package contract test keeps the SDK dependency and server-version constant aligned with package metadata.

## Transport and security coverage

- Config allowlists, paths, sizes, timeouts and rate limits are validated.
- Exact Host and Origin rules are tested.
- Declared and chunked request bodies are bounded before JSON parsing.
- Malformed JSON is rejected without disclosing parser internals.
- Fixed-window rate limits expire and have a hard tracked-identity ceiling.
- HTTP liveness and route handling are integration tested.
- Public error responses do not include raw exception details.

## Phase 4 wire adapter coverage

- Large QuantiFi Decimal values round-trip as strings without JavaScript number conversion.
- MajikMoney values preserve exact integer minor units and reject numeric amounts or unsupported currency codes.
- BigInt values use canonical bounded base-10 strings.
- DateOnly values validate calendar days; ISO date-times require an explicit timezone and reject sub-millisecond precision.
- Unit definitions preserve SI dimensions, scale, offset, and affine consistency; quantities preserve exact Decimal values.
- Recursive serialization rejects cycles, class instances, accessors, sparse arrays, unsupported primitives, and exceeded resource limits.
- The executor registry accepts only explicit wrappers, rejects duplicate IDs, and starts empty.

## Future calculation adapter coverage

Phase 5 executor tests must add direct parity with the public QuantiFi operation, formula-specific argument validation, unknown-field rejection, Decimal and BigInt round trips, MajikMoney currency tests where relevant, date/unit/collection bounds, upstream error mapping, and rejection of unsupported/non-implemented statuses.

Tests remain deterministic. Do not duplicate QuantiFi formula implementation tests. Every bug fix adds a regression test.
