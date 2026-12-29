# ADR 0003: Stateless and Precision-Safe Calculation Boundary

- Status: Accepted
- Date: 2026-12-30

## Context

The first public release provides calculations rather than user records or accounting system state. QuantiFi numerical semantics must survive a JSON wire protocol.

## Decision

The initial service is stateless and does not store request inputs or results. Decimal, money and BigInt values use string-based JSON representations. Money is reconstructed through MajikMoney. No implicit exchange rate, date convention, tax policy or accounting method is selected.

## Consequences

No database is required for the initial calculation service. Logs must redact request and result payloads. Future persistence or saved models requires a new design and privacy review.
