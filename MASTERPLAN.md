# QuantiFi MCP — Masterplan

## Vision

Make QuantiFi's documented financial and mathematical capabilities discoverable to MCP clients through a reliable, precision-safe, secure, and well-documented integration.

ChatGPT provides the conversational interface and reasoning. QuantiFi owns formula definitions, numerical behavior, and the calculation APIs.

## Principles

1. QuantiFi owns formula implementations and metadata.
2. Clients discover and inspect formulas before attempting a calculation.
3. Formula execution is unavailable until an explicit typed executor exists.
4. Decimal, MajikMoney, BigInt, date and unit values require loss-preserving wire adapters before execution is enabled.
5. Implemented and validated states remain distinct.
6. Public operation is bounded, rate-controlled and observable.
7. The service is stateless by default.
8. Future clients reuse the same application services and typed adapters.

## Current phase

The discovery server consumes the published `@thezelijah/quanti-fi@0.2.0` catalogue API (schema `1.0.0`). It provides:

- Four read-only discovery tools: server information, domain listing, formula search, and exact formula description.
- Stateless Streamable HTTP and local stdio transports.
- Request-size, Host/Origin, timeout, and rate controls.
- Contract tests for the upstream catalogue.
- Precision-safe QuantiFi Decimal/date/unit adapters, MajikMoney conversion, bounded BigInt handling, and recursive JSON result serialization.
- An explicit, empty-by-default typed formula executor registry foundation.
- No formula registrations, calculation tool, or calculation execution.

## Target coverage

- 18 financial domains.
- 20 mathematical foundations.
- Cross-cutting Tax capability.
- Formula metadata discovery from upstream QuantiFi catalogue.
- Future typed execution of approved public QuantiFi APIs.
- Precision-safe typed adapters and static executor registry foundation (Phase 4).
- Vitest unit, integration, contract, security and adversarial tests.
- Cloud Run deployment and public MCP publication.

## Excluded from the initial service

Live market data, brokerage, trading, payment processing, custody, accounting ledgers, automatic tax/accounting policy selection, professional advice claims, user accounts, and persistence of financial inputs.

## Workstreams

### A. Upstream catalogue — complete

QuantiFi 0.2.0 provides a machine-readable, versioned catalogue with stable IDs, domain definitions, typed parameter/return metadata, public API references, assumptions/conventions, and implementation/validation states.

### B. MCP server and transports — complete in merged PR #2

Implement the official MCP SDK v2 server, stateless Streamable HTTP, local stdio, health check, validated configuration, graceful shutdown, and request controls.

### C. Catalogue integration — complete in merged PR #2

Consume the public QuantiFi catalogue API, check schema compatibility, and expose info, domain listing, implemented-formula search and exact formula description. The service never constructs a second formula catalogue.

### D. Calculation adapters and registry foundation — implemented in Phase 4

The service now has bounded Decimal, MajikMoney, BigInt, date, unit, quantity, and recursive JSON adapters. A static registry accepts only explicit typed executor wrappers, validates unique IDs, and performs exact Map lookup. It is empty by default and is never generated from catalogue metadata. No formula executes through MCP yet.

### E. Calculation tool surface — Phase 5

Add formula-specific input validators and explicitly approved QuantiFi public operations to the static registry. Add the calculation tool only after direct-SDK parity tests, policies for implemented-but-unvalidated formulas, normalized serialization, and execution budgets are in place.

### F. Security and resilience

Continue request budgets, bounded concurrency, deadlines, rate limiting, redaction, error mapping and adversarial coverage as the calculation surface is introduced.

### G. Deployment and publication

Containerize, deploy a staging revision to Cloud Run, smoke-test the remote MCP endpoint, document it and prepare the public connection/submission.

## Technical baseline

- TypeScript ESM, strict mode.
- Node.js versions supported by QuantiFi.
- Official MCP TypeScript SDK v2.
- Streamable HTTP remotely and stdio locally.
- Zod 4.
- Vitest.
- Published QuantiFi SDK and MajikMoney, with explicit adapter ownership boundaries.
- Google Cloud Run target.
- No persistence in the initial service.

## Release gates

Public calculation execution requires catalogue-to-executor compatibility checks, lossless input/output adapters, direct-SDK parity tests, resource limits, security/adversarial suites, dependency review, and clear disclosure of assumptions. Public hosted release additionally requires staging MCP smoke tests, no raw financial data in logs, verified deployment configuration, and public privacy/support metadata.

See ROADMAP.md for delivery phases. A formula is callable through MCP only when its metadata is implemented, a static executor is registered, its adapter and schema are tested, and current release policy permits execution. Catalogue discovery by itself does not make a formula callable.
