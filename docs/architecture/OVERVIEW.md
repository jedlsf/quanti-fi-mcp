# Architecture Overview

## Purpose

QuantiFi MCP is a public Model Context Protocol server that exposes actual calculation capabilities from the published QuantiFi SDK to MCP clients, initially ChatGPT. It is an integration layer, not a formula engine, ledger or market-data service.

## System context

User → ChatGPT or MCP client → MCP Streamable HTTP → QuantiFi MCP service → published QuantiFi SDK → MajikMoney and QuantiFi numerical foundations.

## Responsibilities

### MCP client
Understands natural language, identifies the user's objective, collects missing assumptions, invokes tools and explains returned results. It is not the computation engine.

### MCP service
Owns stable tool contracts, request validation, discovery orchestration, explicit execution routing, resource budgets, error mapping and precision-safe JSON serialization.

### QuantiFi
Owns formula implementations, stable formula metadata, numerical semantics, assumptions, conventions, resource bounds and method documentation.

### MajikMoney
Owns currency-bearing values. Money inputs must be reconstructed as MajikMoney before invoking methods and serialized without floating-point conversion.

## Request lifecycle

1. Receive named MCP tool and JSON arguments.
2. Enforce transport request size before parsing.
3. Validate shape, depth, length and collection budgets.
4. Resolve exact formula metadata from upstream catalogue.
5. Reject unknown, planned, deferred or policy-blocked formulas.
6. Resolve the formula ID through a static typed executor registry.
7. Convert JSON values to declared SDK types.
8. Execute the public QuantiFi method.
9. Serialize output with precision and unit semantics preserved.
10. Return structured content and human-readable text without persisting the payload.

## Stateless execution

Each calculation is independent. The initial service has no database, implicit session, saved history or ledger mutation. Future persistence requires a separate design and privacy review.

## Formula coverage

The upstream QuantiFi catalogue controls support. Only executable statuses may be invoked. Roadmap items and documentation do not establish implementation.

## Non-goals

Live prices, brokerage, trading, custody, payment processing, accounting ledgers, automatic tax/accounting policy selection, arbitrary expression evaluation, user code execution and default persistence.

## Quality attributes

Correctness through QuantiFi, precision through explicit serialization, safety through bounds and allowlists, extensibility through adapters, privacy through statelessness, and operational observability without logging user financial data.
