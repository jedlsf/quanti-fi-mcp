# QuantiFi MCP Product and Architecture Design

## Intent

Build a public MCP integration that exposes the implemented financial and mathematical capabilities of QuantiFi to ChatGPT and other MCP clients. Let users discover, inspect and invoke actual QuantiFi methods through natural-language workflows without creating a second formula engine.

## Users

Public ChatGPT and MCP-compatible client users, including developers, business operators, finance professionals, analysts, founders and learners. The service is a computational interface and does not certify professional judgment.

## Goals

- Cover all supported public QuantiFi financial and mathematical capabilities.
- Discover formulas from a machine-readable upstream catalogue.
- Describe exact required inputs, outputs, assumptions and conventions.
- Execute only formulas with explicit static adapters.
- Preserve Decimal, MajikMoney, BigInt, date and unit semantics over JSON.
- Provide bounded, stateless, secure remote MCP execution.
- Use Vitest across test layers and strict TypeScript.
- Document structure, API and delivery plan.

## Non-goals

No duplicate formulas, live price feeds, broker/trading actions, custody, payment processing, ledgers, tax filing, automatic professional policy selection, arbitrary code evaluation, user accounts or calculation-input persistence.

## Approaches considered

1. Direct SDK integration through a standalone MCP server — selected. QuantiFi is a published TypeScript ESM package with explicit domain entrypoints. This preserves calculation ownership and minimizes duplication.
2. Standalone REST service with MCP adapter — deferred. It adds an additional API surface and deployment boundary without a current non-MCP consumer requirement.
3. Formula instructions embedded in plugin knowledge — rejected. It duplicates formulas, risks numerical drift and makes calculation results non-authoritative.

## Architecture decisions

TypeScript ESM and strict compiler checks. Official MCP TypeScript SDK v2. Streamable HTTP for public remote clients and stdio for local development. Zod 4 at untrusted boundaries. Published QuantiFi package as the calculation engine. MajikMoney for currency-bearing values. Google Cloud Run as hosting target. Vitest for all test layers. No database or default persistence.

## Upstream dependency

The reviewed QuantiFi package version is 0.1.0. Its current documented API does not yet expose a machine-readable formula catalogue entrypoint. A separate upstream QuantiFi PR must add stable IDs and serializable descriptors before live discovery and execution are implemented. This repository must not invent a competing local catalogue or scrape Markdown at runtime.

## Tool design

Planned tools: get info, list domains, search formulas, describe formula and calculate. Calculate accepts an exact formula ID and an object matching the upstream descriptor. A static typed registry maps IDs to public SDK methods. Unknown and non-executable formulas fail closed.

## Precision

Decimal and money amounts use decimal strings. Money includes an explicit currency code and is reconstructed with MajikMoney. BigInt uses base-10 strings. Dates and unit quantities are explicit. Never route financial values through JavaScript number.

## Security and privacy

All requests are untrusted. Enforce request-size, depth, collection, digit-length, rate, concurrency and time budgets. Do not permit reflection, dynamic imports or expression evaluation. Do not log calculation inputs/outputs or expose stack traces. The service is stateless by default.

## First PR scope

This PR establishes documentation, architecture, folder structure, package and TypeScript configuration, Vitest configuration, validated environment parsing and stable integration errors. It does not implement MCP transports, formula discovery or calculation execution.

## Success criteria

The repository has a coherent architecture and executable scaffold, initial tests cover configuration and error contracts, non-implemented features are clearly labeled, and later implementation work can be divided into independent milestones.
