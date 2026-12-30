# Architecture Overview

## Purpose

QuantiFi MCP is a public Model Context Protocol server that exposes formula discovery and canonical metadata from the published QuantiFi SDK. It is an integration layer, not a formula engine, ledger, or market-data service.

The current discovery phase does not execute calculations.

## System context

User → ChatGPT or MCP client → MCP Streamable HTTP / stdio → QuantiFi MCP tools → application discovery service → QuantiFi catalogue adapter → published QuantiFi 0.2.0 catalogue API.

## Responsibilities

### MCP client

Understands natural language, identifies the user's objective, collects assumptions, invokes discovery tools and explains returned metadata. It remains responsible for choosing whether a separate future calculation capability is appropriate.

### MCP service

Owns stable discovery tool contracts, request validation, domain/filter behavior, schema compatibility checks, transport lifecycle, request budgets, safe error mapping, and operational controls.

### QuantiFi

Owns formula definitions, stable formula metadata, domain taxonomy, input/output type metadata, numerical semantics, assumptions, conventions, implementation/validation status, and public method documentation.

### MajikMoney

Owns currency-bearing values for future calculation execution. The discovery phase does not accept or convert money inputs.

## Implemented discovery lifecycle

1. Receive an MCP tool request.
2. Apply HTTP Host/Origin, request-size, and rate controls at the transport boundary.
3. Validate the tool input through strict Zod schemas.
4. Check the upstream catalogue schema is exactly `1.0.0`.
5. Resolve canonical domain or formula metadata through the QuantiFi public catalogue API.
6. Expose only formula descriptors marked implemented.
7. Preserve upstream validation status without inference.
8. Return MCP structured content and concise text without persisting inputs or outputs.

## Future calculation lifecycle

A separate future phase may validate a formula-specific input schema, resolve an exact formula ID through a static typed executor registry, hydrate lossless Decimal/MajikMoney/BigInt/date/unit values, invoke one documented QuantiFi public method, and serialize the result. It must not use reflection, a user-selected import path, arbitrary property dispatch, or the Commander CLI.

## Stateless runtime

Each HTTP request uses a fresh sessionless MCP server/transport pair. Local stdio is a long-lived process transport. No database, implicit session, saved history, calculation request, or ledger mutation exists.

## Non-goals

Live prices, brokerage, trading, custody, payment processing, accounting ledgers, automatic tax/accounting policy selection, arbitrary expression evaluation, user code execution, and default persistence.

## Quality attributes

Correctness through QuantiFi metadata, contract safety through schema version checks, bounded transport inputs, privacy through statelessness, and extensibility through application-owned ports and adapters.
