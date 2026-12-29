# API Reference

## Status

This document defines the planned public MCP tool contract. The scaffold PR does not register these tools yet. A tool is supported only after its handler, schema, implementation, contract tests and documentation have been merged.

## Server identity

- MCP name: quanti-fi
- Display name: QuantiFi
- Purpose: Financial intelligence and mathematical computation powered by the QuantiFi SDK.
- Remote transport: MCP Streamable HTTP.
- Default endpoint path: /mcp.

## Planned tools

| Tool | Status | Purpose |
|---|---|---|
| quanti_fi_get_info | Planned | Return integration and SDK compatibility information. |
| quanti_fi_list_domains | Planned | List supported financial domains and mathematical foundations. |
| quanti_fi_search_formulas | Planned | Search upstream formula metadata. |
| quanti_fi_describe_formula | Planned | Return a formula's canonical contract. |
| quanti_fi_calculate | Planned | Invoke one allowlisted QuantiFi formula. |

## quanti_fi_get_info

Input: empty object.

Output fields: server name and version, exact QuantiFi package version, catalogue contract version, and supported capability identifiers.

## quanti_fi_list_domains

Optional inputs:
- includeFoundations: boolean, default true.
- includeTaxCapability: boolean, default true.

Output is derived from upstream metadata and identifies domain ID, category, display name, summary, and executable formula count. Planned and deferred formulas are excluded from executable counts.

## quanti_fi_search_formulas

Inputs:
- query: required, trimmed, non-empty string, maximum 200 characters.
- domain: optional exact domain identifier.
- executableOnly: optional boolean, default true.

Output items include stable ID, name, summary, domain, implementation and validation status, and concise required-input metadata.

## quanti_fi_describe_formula

Input: exact formulaId string, maximum 128 characters.

Output includes canonical descriptor, input and output field definitions, constraints, units, currency semantics, assumptions, conventions, public SDK method reference, and implementation/validation status.

Missing metadata must not be synthesized or guessed.

## quanti_fi_calculate

Inputs:
- formulaId: required exact stable ID.
- inputs: required JSON object matching the descriptor's declared fields and semantic types.

Output includes formula ID, QuantiFi version, normalized inputs, structured result, units or currency, assumptions, conventions, status and warnings.

Execution rules:
- Only formula IDs in the static executor registry can run.
- Only upstream statuses approved by release policy are executable.
- The server calls documented public QuantiFi methods.
- No expression evaluation, arbitrary property access or dynamic imports.
- Decimal values remain decimal strings.
- Monetary values are reconstructed using MajikMoney.
- BigInt values remain base-10 integer strings.
- No exchange rate, tax regime or professional policy is inferred.

## Error contract

| Code | Meaning |
|---|---|
| INVALID_ARGUMENT | Input violates the declared contract. |
| FORMULA_NOT_FOUND | Formula ID is absent from the catalogue. |
| FORMULA_NOT_IMPLEMENTED | Formula is not executable. |
| FORMULA_NOT_VALIDATED | Formula is implemented but blocked by release policy. |
| RESOURCE_LIMIT_EXCEEDED | A request or computational budget was exceeded. |
| DEPENDENCY_ERROR | Upstream SDK or adapter failure. |
| INTERNAL_ERROR | Unexpected service error; details are withheld. |

Public errors never contain stack traces, environment values, secrets or full calculation inputs.

## Numeric wire values

- Decimal: string.
- Money: object containing amount as a decimal string and an explicit currency code.
- BigInt: base-10 integer string.
- Date-only: YYYY-MM-DD.
- Unit quantity: object containing decimal value string and unit identifier.
- Vector and matrix: bounded arrays of decimal strings.

JSON numbers are allowed only where the upstream contract explicitly declares a safe integer or bounded non-financial numeric value.
