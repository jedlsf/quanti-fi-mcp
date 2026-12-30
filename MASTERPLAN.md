# QuantiFi MCP — Masterplan

## Vision

Make QuantiFi's documented financial and mathematical capabilities discoverable and selectively executable through a reliable, precision-safe, secure, and well-documented MCP integration.

ChatGPT provides the conversational interface and reasoning. QuantiFi owns formula definitions, numerical behavior, and calculation APIs.

## Principles

1. QuantiFi owns formula implementations and metadata.
2. Clients discover and inspect formulas before a calculation.
3. Only explicitly registered static public SDK operations may execute.
4. Decimal, MajikMoney, BigInt, date and unit values use loss-preserving adapters.
5. Implemented and validated states remain distinct.
6. Execution is formula-specific, resource-bounded and observable.
7. The service is stateless by default.
8. Future clients reuse the same application services and typed adapters.

## Current phase status

- Phases 0–3: merged and implemented.
- Phase 4: adapter and registry foundation merged in PR #3. Verification is still pending; see docs/verification/PHASE_4_VERIFICATION.md.
- Phase 5: typed calculation surface is implemented on the current feature branch, with verification pending. It registers four scalar BasicFinance formulas and exposes one quanti_fi_calculate tool.
- Phase 6 onward: security hardening, protocol-level end-to-end tests, deployment and public release remain planned.

## Current capabilities

The service consumes @thezelijah/quanti-fi@0.2.0 and catalogue schema 1.0.0. It provides four read-only discovery tools and one calculation tool over four explicit formula registrations.

The initial calculation formulas are BF.CAGR, BF.PERCENTAGE_CHANGE, BF.RATIO, and BF.DISCOUNT_FACTOR. Each uses decimal-string input, the public QuantiFi SDK method, exact upstream descriptor matching, and result serialization through the Phase 4 bounded adapter. All four are currently marked pending by upstream validation metadata and are individually opted in with rationale; calculation responses disclose that status.

Every other implemented catalogue entry remains discoverable but not callable until a reviewed static registration and direct SDK parity tests are added.

## Workstreams

### A. Upstream catalogue — complete

QuantiFi 0.2.0 provides a machine-readable, versioned catalogue with stable IDs, domain definitions, typed parameter/return metadata, public API references, assumptions/conventions, and implementation/validation states.

### B. MCP server and transports — complete in merged PR #2

Official MCP SDK v2 server, stateless Streamable HTTP, local stdio, health check, validated configuration, graceful shutdown, and request controls.

### C. Catalogue integration — complete in merged PR #2

Public QuantiFi catalogue adapter, schema compatibility checks, server info, domain listing, implemented-formula search, and exact formula description.

### D. Precision-safe adapters and registry foundation — implemented in merged PR #3; verification pending

Decimal, MajikMoney, BigInt, date, unit, quantity, recursive JSON serialization, and a static typed registry foundation. The Phase 4 checklist is still open until fresh typecheck, test, and build commands are recorded.

### E. Calculation execution — implemented in Phase 5 branch; verification pending

One calculation tool, strict per-formula input parsers, static public SDK operation wrappers, validation status policy, descriptor-to-registration consistency checks, direct parity tests, and normalized result serialization. Current initial formula coverage is deliberately narrow.

### F. Security and resilience — next

Extend adversarial coverage, protocol-level execution tests, request budgets, bounded concurrency, deadlines, dependency review, and CPU isolation before registering expensive methods. Do not treat the current post-completion elapsed check as hard CPU preemption.

### G. Deployment and publication — later

Containerize, deploy a staging revision to Cloud Run, smoke-test the remote MCP endpoint, document it, and prepare the public connection/submission.

## Technical baseline

- TypeScript ESM, strict mode.
- Supported Node.js versions in package.json.
- Official MCP TypeScript SDK v2.
- Streamable HTTP remotely and stdio locally.
- Zod 4.
- Vitest.
- Published QuantiFi SDK and MajikMoney with explicit adapter ownership boundaries.
- Google Cloud Run target.
- No persistence in the initial service.

## Release gates

Public calculation execution requires direct-SDK parity tests, formula-specific input validation, exact descriptor-to-registration matching, lossless adapters, validation policy, bounded outputs and inputs, security/adversarial tests, dependency review, and clear disclosure of assumptions. Public hosted release additionally requires staging MCP smoke tests, no raw financial data in logs, verified deployment configuration, and public privacy/support metadata.

See ROADMAP.md for delivery phases. A formula is callable only when its metadata is implemented, a static executor is registered, its schema and adapters are tested, current validation policy permits execution, and the runtime descriptor still matches the trusted registration. Catalogue discovery by itself does not make a formula callable.
