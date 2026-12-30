# MCP Tool Contracts

The discovery phase registers four read-only tools using strict Zod 4 input schemas and returns structured MCP content plus concise text. Handlers remain thin and delegate to the application catalogue service.

## Principles

- Four stable tools; catalogue coverage does not generate one MCP tool per formula.
- QuantiFi is the only source of formula descriptors.
- Only implemented descriptors are exposed.
- Preserve independent validation status.
- Formula metadata is not an executable registry.
- Reject unknown input keys.
- Do not claim professional advice or execute calculations.

## `quanti_fi_get_info`

Input: empty object.

Output: server name/version, exact QuantiFi SDK version, catalogue schema version, discoverable implemented formula/operation counts, capability identifiers, and `calculationExecutionAvailable: false`.

## `quanti_fi_list_domains`

Optional inputs:

- `includeFoundations`: boolean, default true.
- `includeTaxCapability`: boolean, default true.

Output: domain ID, category, name, summary, public import path when present, implemented/discoverable formula count, and independently validated formula count. Raw total formula counts that include planned/deferred entries are not exposed.

## `quanti_fi_search_formulas`

Inputs:

- `query`: required trimmed string, 1–200 characters.
- `domainId`: optional exact domain identifier, 1–64 characters.

Only `implementationStatus: "implemented"` descriptors are returned. Items preserve upstream IDs, descriptions, status, operation metadata, public API references, input/output wire types, compatibility classification, and source details.

## `quanti_fi_describe_formula`

Input:

- `formulaId`: exact stable formula ID, trimmed, 1–128 characters.

Returns one exact canonical descriptor only when the upstream implementation status is `implemented`. An unvalidated-but-implemented formula retains `validationStatus: "pending"`; no validation state is inferred.

## No calculation tool in this phase

There is no `quanti_fi_calculate` tool. It will be added only after an explicit static executor registry, formula-specific argument validation, precision-safe SDK adapters, execution limits, and direct-SDK parity tests are complete. No user-controlled method name, property path, import path, expression, or Commander CLI invocation is executed.

## Errors

- `INVALID_ARGUMENT`: the supplied query or formula ID is malformed.
- `CATALOG_SCHEMA_INCOMPATIBLE`: upstream schema version differs from the supported version.
- `FORMULA_NOT_FOUND`: stable formula ID is absent.
- `FORMULA_NOT_IMPLEMENTED`: descriptor exists but is not marked implemented.
- `INTERNAL_ERROR`: generic safe failure; internal details are withheld.
