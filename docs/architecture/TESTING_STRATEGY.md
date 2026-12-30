# Testing Strategy

Vitest is the required runner for unit, integration, contract, security and adversarial test suites. Tests use TypeScript and the Node environment.

## Layers

| Layer | Path | Purpose |
|---|---|---|
| Unit | tests/unit | Configuration, catalogue behavior, security limits, tool registration, precision-safe adapters, recursive serialization, registry and calculation service. |
| Integration | tests/integration | Node HTTP transport, health route, Host/Origin rejection, and HTTP body controls. |
| Contract | tests/contract | Public QuantiFi 0.2.0 catalogue schema, package-version alignment, domain counts, stable IDs, and descriptor lookup. |
| Security | tests/security | Request limits, rate limiting, redaction and transport guards. |
| Adversarial | tests/adversarial | Malformed payloads, oversized chunked bodies, schema drift, hostile input, and child-process protocol failures. |
| Fixtures | tests/fixtures | Deterministic synthetic and non-sensitive fixtures, including controlled child-process behaviors. |

## Commands

    npm run typecheck
    npm test
    npm run build
    npm run check

npm run typecheck checks production source and test TypeScript separately. npm run check runs typecheck, the complete Vitest suite and build.

## Discovery contract coverage

- Unsupported catalogue schema prevents service construction.
- Server info reports exact SDK/catalogue versions and whether calculation execution is composed.
- Domain filters and implemented-only counts do not expose non-implemented formula entries.
- Formula search uses upstream metadata and restricts results to implemented descriptors.
- Exact lookup returns only implemented descriptors; unknown and non-implemented IDs return stable errors.
- Adapter tests verify the published catalogue API and domain/count consistency.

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
- DateOnly validates calendar days; ISO date-times require an explicit timezone and reject sub-millisecond precision.
- Unit definitions preserve SI dimensions, scale, offset, and affine consistency; quantities preserve exact Decimal values.
- Recursive serialization rejects cycles, class instances, accessors, sparse arrays, unsupported primitives, and exceeded resource limits.
- The registry accepts explicit wrappers, rejects duplicate IDs, and starts empty in Phase 4.

## Phase 5 calculation coverage

- Every registered operation is compared to the same public QuantiFi SDK method using equivalent inputs.
- Formula input schemas reject missing, additional, numeric, non-finite, malformed, and oversized decimal values.
- Runtime verifies exact formula ID, implemented state, direct compatibility, exact mapping, public API identity, and ordered required parameters before invocation.
- Unregistered implemented formulas remain discovery-only.
- Pending formulas require per-registration allow-pending and rationale; responses disclose the upstream pending status.
- Normalized input byte, concurrency, elapsed-time, and output serializer limits are covered.
- SDK exceptions map to safe errors without exposing raw exception text or stack traces.

## Phase 6 isolation and adversarial coverage

- Process-runner tests use a real child process and a deterministic fixture worker.
- A synchronous runaway worker is terminated by the parent at the hard deadline.
- A child error returns a stable code without raw diagnostics.
- Extra fields and malformed IPC envelopes fail closed.
- Output envelopes above the aggregate byte cap are rejected.
- Service input and output byte budgets are enforced.
- Separate calculation-service instances share one admission gate and reject the fifth active calculation.
- Existing formula parity tests remain separate from process startup mechanics.

## Verification status

Phase 4, Phase 5, and Phase 6 local verification remains open until fresh command output is recorded. Use docs/verification/PHASE_4_VERIFICATION.md and docs/verification/PHASE_6_VERIFICATION.md to record typecheck, test, build, and full-check results. Tests remain deterministic. Do not duplicate QuantiFi formula implementation tests; every bug fix adds a regression test.
