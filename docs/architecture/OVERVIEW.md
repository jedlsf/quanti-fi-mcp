# Architecture Overview

## Purpose

QuantiFi MCP exposes formula discovery and a curated calculation surface from the published QuantiFi SDK. It is an integration layer, not a formula engine, ledger, market-data service, or policy selector.

## System context

User → ChatGPT or MCP client → MCP Streamable HTTP / stdio → discovery and calculation tools → application services → QuantiFi and MajikMoney adapters → published SDK APIs.

## Responsibilities

### MCP client

Understands natural language, identifies the user's objective, collects assumptions, invokes discovery/calculation tools, and explains returned metadata and outputs. It must not infer unstated financial conventions.

### MCP service

Owns stable tool contracts, request validation, catalogue compatibility, static executor registration, descriptor/registration consistency checks, resource budgets, safe error mapping, and operational controls.

### QuantiFi

Owns formula definitions, stable formula metadata, domain taxonomy, input/output type metadata, numerical semantics, assumptions, conventions, implementation/validation status, and public method behavior.

### MajikMoney

Owns currency-bearing values. The money adapter transports exact minor-unit integer strings with explicit currency codes. No major-unit number conversion or implicit FX conversion is performed.

## Discovery lifecycle

1. Receive an MCP discovery request.
2. Apply transport controls.
3. Validate the tool input through strict Zod schemas.
4. Check the upstream catalogue schema is exactly 1.0.0.
5. Resolve canonical domain or formula metadata through the QuantiFi public catalogue API.
6. Expose only formula descriptors marked implemented.
7. Preserve upstream validation status without inference.
8. Return MCP structured content without persistence.

## Calculation lifecycle

1. Receive formulaId and a JSON inputs object.
2. Normalize the input through the bounded Phase 4 serializer and enforce the 16 KiB calculation-input limit.
3. Resolve the exact descriptor by formula ID and require implementationStatus implemented.
4. Resolve an exact static executor from the private registry. No catalogue field or caller-supplied member name is executed.
5. Compare descriptor aggregate compatibility, operation mapping, direct wire compatibility, public API identity, ordered required parameter names, and serialization metadata against the registration.
6. Apply the registered validation policy. Pending validation is rejected by default; each allowed pending formula needs its own rationale and yields a disclosure notice.
7. Parse formula inputs with the registered strict Zod schema.
8. Call the statically imported QuantiFi operation.
9. Normalize the result through the Phase 4 serializer and return validation status and result metadata.

## Phase 5 execution set

The default registry contains four low-cost scalar BasicFinance operations: CAGR, percentage change, ratio, and discount factor. All inputs are decimal strings. Other implemented descriptors remain discoverable but are not executable through MCP.

## Resource and isolation boundaries

Calculation input size is limited to 16 KiB; concurrent calculations are limited to four; elapsed execution time is measured against a 2,500 ms budget after synchronous SDK work returns; results use the bounded serializer. The elapsed check does not interrupt synchronous CPU work. Expensive operations are excluded until a later phase adds worker/process isolation.

## Stateless runtime

Each HTTP request uses a fresh sessionless MCP server/transport pair. Local stdio is a long-lived process transport. No database, implicit session, saved history, calculation request, or ledger mutation exists.

## Non-goals

Live prices, brokerage, trading, custody, payment processing, accounting ledgers, automatic tax/accounting policy selection, arbitrary expression evaluation, user code execution, and default persistence.

## Quality attributes

Correctness through QuantiFi metadata and direct SDK calls, contract safety through schema/version checks, bounded transport and calculation inputs, privacy through statelessness, and extensibility through application-owned ports and adapters.
