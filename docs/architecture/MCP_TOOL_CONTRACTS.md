# MCP Tool Contracts

The server exposes four read-only discovery tools and one curated calculation tool using strict Zod 4 schemas. Handlers remain thin and delegate to application services.

## Shared principles

- QuantiFi is the only source of formula descriptors and numerical behavior.
- Only implemented descriptors are discoverable.
- Validation status is preserved exactly as upstream.
- Formula metadata is not an executable registry.
- Calculation dispatch is exact formula-ID lookup into trusted static handlers.
- Unknown input keys and unsupported value shapes are rejected.
- No professional-advice claim or inferred financial assumption is made.

## Discovery tools

### quanti_fi_get_info

Input: empty object.

Output: server name/version, exact QuantiFi SDK version, catalogue schema version, discoverable implemented formula/operation counts, capabilities, and calculationExecutionAvailable. The calculation flag reflects whether the composed server registry is non-empty.

### quanti_fi_list_domains

Optional inputs:
- includeFoundations: boolean, default true.
- includeTaxCapability: boolean, default true.

Output: domain ID, category, name, summary, optional public import path, implemented/discoverable formula count, and independently validated formula count.

### quanti_fi_search_formulas

Inputs:
- query: required trimmed string, 1–200 characters.
- domainId: optional exact domain identifier, 1–64 characters.

Only implementationStatus implemented descriptors are returned. Items preserve upstream IDs, descriptions, status, operation metadata, public API references, input/output wire types, compatibility classification, and source details.

### quanti_fi_describe_formula

Input:
- formulaId: exact stable formula ID, trimmed, 1–128 characters.

Returns one exact canonical descriptor only when the upstream implementation status is implemented. Validation status remains unchanged; pending does not imply validated.

## quanti_fi_calculate

Input:
- formulaId: required exact stable ID, trimmed, 1–128 characters.
- inputs: required JSON object; formula-specific parser rejects missing, extra, or incorrectly typed fields.

The tool routes only through the static registry. It does not read a method name from the request and does not create handlers from catalogue metadata.

### Currently registered formulas

| Formula ID | Public SDK method | Required fields |
|---|---|---|
| BF.CAGR | BasicFinance.cagr | beginningValue, endingValue, periods |
| BF.PERCENTAGE_CHANGE | BasicFinance.percentageChange | previous, current |
| BF.RATIO | BasicFinance.ratio | numerator, denominator |
| BF.DISCOUNT_FACTOR | BasicFinance.discountFactor | ratePerPeriod, periods |

Scalar inputs are finite bounded decimal strings only. JSON numbers are rejected. All four handlers call QuantiFi's public SDK methods directly.

### Descriptor and registration gate

Before invocation, the application requires:
- implementationStatus implemented;
- descriptor-level mcpCompatibility direct;
- an exact matching operation with mcpCompatibility direct and mapping exact;
- matching public import path, export name, member name, and member kind;
- identical ordered required input names;
- all input and return types marked mcpSerializable.

Any mismatch returns FORMULA_NOT_EXECUTABLE.

### Validation policy

The default registration policy is validated-only. Pending formula execution requires an explicit per-registration allow-pending policy and a 20–500 character rationale. Successful results include the upstream validationStatus and a pending notice. This policy does not mutate the catalogue or assert upstream validation.

### Output

Successful results contain formulaId, formulaName, validationStatus, optional validationNotice, and normalized result. Decimal results are strings.

### Budgets

- 16,384 bytes of normalized input.
- Four concurrent calculations.
- 2,500 ms elapsed budget, measured after synchronous SDK work returns.
- Phase 4 serialized result limits.

The elapsed-time budget is not CPU preemption. High-cost operations remain excluded until worker/process isolation exists.

## Errors

- INVALID_ARGUMENT: malformed inputs or formula-specific schema violation.
- CATALOG_SCHEMA_INCOMPATIBLE: unsupported catalogue schema.
- FORMULA_NOT_FOUND: formula ID is absent.
- FORMULA_NOT_IMPLEMENTED: formula exists but is not implemented.
- FORMULA_NOT_EXECUTABLE: implemented formula has no approved matching executor.
- FORMULA_NOT_VALIDATED: validation is pending and the individual registration has not opted in.
- RESOURCE_LIMIT_EXCEEDED: request or execution budget was exceeded.
- DEPENDENCY_ERROR: public SDK or adapter operation failed.
- INTERNAL_ERROR: generic safe failure; internal details are withheld.
