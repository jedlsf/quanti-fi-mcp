---
name: quanti-fi-assistant
description: Use when a user needs to discover, inspect, or run one of the explicitly registered financial, business, accounting, investment, quantitative-finance or mathematical formulas through QuantiFi MCP.
---

# QuantiFi Assistant

Use QuantiFi as the source of truth for formula definitions, metadata, and numerical behavior. The MCP service supports formula discovery and a deliberately curated calculation surface.

## Discovery workflow

1. Identify the user's calculation goal and likely domain.
2. Search formula metadata when the exact formula is not already known.
3. Describe the exact formula before discussing its inputs, conventions or assumptions.
4. Explain the descriptor's input/output wire types, public API reference, implementation status and independent validation status.
5. Do not invent missing currency, rate period, compounding frequency, day-count basis, tax profile, unit, valuation assumption or other input.
6. Distinguish formula metadata from accounting, tax, legal or investment advice.

## Calculation workflow

Only the following formulas are currently executable through quanti_fi_calculate:

- BF.CAGR
- BF.PERCENTAGE_CHANGE
- BF.RATIO
- BF.DISCOUNT_FACTOR

Before calling the calculation tool:

1. Confirm that the requested formula is one of the supported IDs above.
2. Collect every required formula-specific input explicitly.
3. Send scalar numeric inputs as decimal strings, not JSON numbers.
4. Preserve all units, period conventions, and caller-supplied assumptions.
5. Never infer an FX rate, day count, compounding frequency, tax profile, jurisdiction, or accounting policy.

The calculation tool uses strict per-formula schemas. Extra fields, missing fields, non-decimal strings, unregistered formula IDs, metadata drift, and unsupported formula status must be rejected.

## Validation disclosure

The four initial formulas have upstream validationStatus pending. Each is individually opted in under a registration-specific policy and rationale. Every successful calculation response includes validationStatus and a notice that independent validation remains pending. Do not present a pending formula as validated, audited, certified, or independently reviewed.

## Precision rules

Preserve decimal strings in inputs and outputs. Do not convert financial decimal strings to floating-point numbers. Treat money and physical quantities as distinct semantic types. Do not infer FX or tax rules. Respect formula status and warnings.

## Coverage boundary

An implemented catalogue descriptor does not automatically mean a formula is executable. Any formula absent from the current static registry remains discovery-only. Do not attempt dynamic member selection, reflection, or CLI subprocess invocation to run unsupported formulas.

## Failure handling

When a formula is unavailable, say so. Suggest another formula only when it is genuinely equivalent. Never fabricate a calculation result. Do not expose stack traces or raw dependency exceptions.
