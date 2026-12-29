# QuantiFi MCP — Masterplan

## Vision

Make QuantiFi's existing financial and mathematical computation capabilities accessible to public MCP clients through a reliable, precision-safe, secure and documented integration.

ChatGPT provides the conversational interface and reasoning. QuantiFi performs the calculations.

## Principles

1. QuantiFi owns formula implementations and metadata.
2. Users can discover and inspect formulas before invoking them.
3. Only explicitly registered formula IDs can execute.
4. Decimal, MajikMoney and BigInt values remain lossless across JSON.
5. Implemented, validated, planned and deferred status remain distinct.
6. Public operation is bounded, rate-controlled and observable.
7. Calculation requests are stateless by default.
8. Future clients reuse the same application services and typed adapters.

## Included scope

- 18 financial domains.
- 20 shared mathematical foundations.
- Cross-cutting Tax capability.
- Formula catalogue discovery and description.
- Execution through public QuantiFi SDK methods.
- Typed input/output adapters.
- Streamable HTTP and optional local stdio.
- Vitest unit, integration, contract and security tests.
- Cloud Run deployment and public plugin publication.

## Excluded from initial scope

Live market data, brokerage, trading, payment processing, custody, accounting ledgers, automatic tax or accounting policy selection, professional advice claims, user accounts and persistence of financial inputs.

## Workstreams

### A. Upstream catalogue

Add a machine-readable, versioned formula catalogue to QuantiFi. Descriptors must cover stable formula IDs, domains, input/output metadata, semantic value types, assumptions, conventions and implementation/validation status. The public export must have tests and API documentation.

### B. MCP foundation

Implement server factory, official MCP SDK v2, Streamable HTTP, local stdio, configuration, errors, health checks and graceful shutdown.

### C. Catalogue integration

Consume upstream metadata. Add compatibility checks, search and describe services. Fail closed for unknown and non-executable entries.

### D. Calculation adapters

Map formula IDs to typed, explicit public SDK calls. Reconstruct Decimal inputs, MajikMoney amounts, BigInt and structured models without lossy conversion.

### E. Tool surface

Register info, list domains, search, describe and calculate tools. Keep tool handlers thin and test schemas and structured outputs.

### F. Security and resilience

Add request budgets, limits, rate limiting, concurrency controls, deadlines, redaction, error mapping and adversarial tests.

### G. Deployment and publication

Containerize, deploy a staging revision to Cloud Run, smoke-test the remote MCP endpoint, document it and prepare the public plugin submission.

## Technical baseline

- TypeScript ESM, strict mode.
- Node.js versions supported by QuantiFi.
- Official MCP TypeScript SDK v2.
- Streamable HTTP for remote hosting.
- Zod 4.
- Vitest.
- Published QuantiFi SDK and MajikMoney.
- Google Cloud Run target.
- No persistence in the initial service.

## Release gates

Public launch requires the upstream catalogue, catalogue-to-executor compatibility checks, direct-SDK parity tests for exposed formulas, full Vitest/typecheck/build checks, security and adversarial suites, dependency review, staging MCP smoke tests, no raw financial inputs in logs, and verified public plugin metadata and domain connection.

See ROADMAP.md for delivery phases. A formula is supported only when its upstream descriptor exists, its status is executable, an explicit typed executor is registered, input/output adapters are tested, and API documentation is current.
