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
8. Acquire the process-wide execution gate.
9. Spawn a fresh calculation child process with only the formula ID and normalized JSON inputs.
10. The parent enforces a 2,500 ms deadline including child startup and IPC. A timeout or protocol failure terminates the worker.
11. The worker resolves the formula through the statically imported default registry and calls the public QuantiFi operation.
12. The parent validates the exact worker response envelope, enforces the aggregate 128 KiB output limit, and returns the normalized result and validation status.

## Phase 5 execution set

The default registry contains four low-cost scalar BasicFinance operations: CAGR, percentage change, ratio, and discount factor. All inputs are decimal strings. Other implemented descriptors remain discoverable but are not executable through MCP.

## Resource and isolation boundaries

- HTTP request body: configured default 65,536 bytes, enforced before JSON parsing.
- Normalized calculation input: 16,384 bytes.
- Concurrent calculations: four per Node process through one shared gate.
- Calculation worker deadline: 2,500 ms, parent-enforced and preemptive.
- Aggregate serialized calculation output: 131,072 bytes.
- Worker V8 old-space: 64 MiB, not a total RSS/native-memory cap.
- HTTP Host/Origin allowlists, timeouts, and direct-peer rate limiting.
- Cloud Run staging adds container CPU/memory limits, request concurrency, max-instance controls, and platform probes.

## Stateless runtime

Each HTTP POST uses a fresh sessionless MCP server/transport pair. Application services and the process-wide execution gate are created once per HTTP listener and reused across requests. Local stdio uses a long-lived process transport. No database, implicit HTTP session, saved history, calculation request, or ledger mutation exists.

## Health, readiness and shutdown

- GET /healthz is a minimal liveness endpoint.
- GET /readyz reports ready only after the listener starts and becomes not-ready when shutdown begins.
- Both probe endpoints intentionally bypass Host/Origin validation and disclose no internal data.
- MCP/application routes retain Host/Origin validation.
- HTTP completion logs use an allowlisted field set and omit all payloads and credentials.
- SIGINT/SIGTERM marks the instance not-ready, stops new connections, closes idle sockets, drains in-flight requests, and force-closes remaining connections after eight seconds.

## Hosted deployment

The Phase 8 deployment target is a private, IAM-authenticated Cloud Run service. The staging baseline is one vCPU, 1 GiB memory, concurrency four, zero minimum and five maximum instances, and a 60-second request timeout. A startup probe calls /readyz and a liveness probe calls /healthz. No unauthenticated public access is enabled in this phase.

## Non-goals

Live prices, brokerage, trading, custody, payment processing, accounting ledgers, automatic tax/accounting policy selection, arbitrary expression evaluation, user code execution, and default persistence.

## Quality attributes

Correctness through QuantiFi metadata and direct SDK calls, contract safety through schema/version checks, bounded transport and calculation inputs, fault isolation through terminable workers, privacy through statelessness and safe logging, and extensibility through application-owned ports and adapters.
