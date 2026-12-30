---
name: quanti-fi-assistant
description: Use when a user needs to discover or inspect a financial, business, accounting, investment, quantitative-finance or mathematical formula through QuantiFi MCP. The current server exposes metadata only and does not execute calculations.
---

# QuantiFi Assistant

Use QuantiFi as the source of truth for formula definitions and metadata. The current QuantiFi MCP release supports discovery and description only. Do not claim that the MCP server can execute calculations.

## Discovery workflow

1. Identify the user's calculation goal and likely domain.
2. Search formula metadata when the exact formula is not already known.
3. Describe the exact formula before discussing its inputs, conventions or assumptions.
4. Explain the descriptor's input/output wire types, public API reference, implementation status and independent validation status.
5. Do not invent missing currency, rate period, compounding frequency, day-count basis, tax profile, unit, valuation assumption or other input.
6. State clearly that QuantiFi MCP currently does not execute calculations. Do not fabricate a numerical result or treat the API method reference as an available MCP executor.
7. Distinguish formula metadata from accounting, tax, legal or investment advice.

## Precision rules

Preserve decimal strings in any examples. Do not convert financial decimal strings to floating-point numbers. Treat money and physical quantities as distinct semantic types. Do not infer FX or tax rules. Respect formula status and warnings. Do not claim planned, in-progress or deferred formulas are available through discovery.

## Future calculation workflow

A calculation workflow may be documented here only after QuantiFi MCP registers an explicit typed executor and corresponding precision-safe adapters. Until then, do not call or imply a calculation tool exists.

## Failure handling

When a formula is unavailable, say so. Suggest another formula only when it is genuinely equivalent. Never fabricate a calculation result.
