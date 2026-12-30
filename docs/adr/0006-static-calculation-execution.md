# ADR 0006: Static, Precision-Safe Calculation Execution

- Status: Accepted
- Date: 2026-12-30

## Context

QuantiFi publishes machine-readable formula descriptors, but descriptor metadata is not an execution authorization. A public API reference can change, an operation may require an adapter, and formula implementation status is distinct from independent validation status. MCP clients need a useful calculation capability without making catalogue data executable or allowing arbitrary SDK member selection.

## Decision

1. Register one quanti_fi_calculate tool for all supported formula IDs. Do not create one MCP tool per formula.
2. Populate a private registry only with trusted, statically imported operation wrappers. No catalogue-driven registration, reflection, dynamic import, user-controlled property path, expression evaluation, or CLI subprocess is allowed.
3. Each registration owns an exact formula ID, public API identity, ordered required parameter names, strict formula-specific parser, and handler.
4. Before invocation, compare the upstream descriptor's implementation state, aggregate compatibility, exact operation mapping, direct serializability, API identity, and required parameter order against the registration. Drift fails closed.
5. The default validation policy is validated-only. A formula with pending independent validation may be executed only when that exact registration opts in with allow-pending and a non-empty review rationale. Every response then includes validationStatus: "pending" and a disclosure notice. The rationale does not imply upstream validation.
6. All numeric scalar inputs use the Phase 4 Decimal string adapter. Results pass through the bounded MCP serializer.
7. Initial registrations are limited to four low-cost scalar BasicFinance operations. Expensive iterative, simulation, market-data, account, or ledger operations are not registered in this phase.
8. Bound normalized input size, concurrent executions, elapsed time, collection size, and serialized output. The current elapsed-time check is a post-completion budget for synchronous SDK calls, not CPU preemption; expensive future operations require worker/process isolation in the security phase.
9. No financial assumption, day-count basis, FX rate, tax policy, jurisdiction, or accounting method is inferred.

## Consequences

The first calculation surface is intentionally narrow but uses the actual SDK and preserves numeric semantics. Formula coverage grows only through reviewed static registrations and parity tests. Catalogue discovery remains available for every implemented descriptor, even when that formula is not executable through MCP.
