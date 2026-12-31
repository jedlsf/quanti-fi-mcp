# Formula execution and SDK coverage

## Source of truth

QuantiFi MCP does not own or reproduce financial or mathematical formula implementations. The published QuantiFi SDK owns the formula implementations, public API, catalogue metadata, implementation status, validation status, and numerical conventions.

QuantiFi MCP reads the SDK's machine-readable catalogue during a build-time generation step and creates a TypeScript static operation allowlist. It does not dynamically evaluate catalogue strings or resolve caller-supplied method names at runtime.

## What is generated

Run:

~~~powershell
npm run generate:executors
~~~

The generator:

1. Reads formula descriptors whose upstream implementation status is `implemented`.
2. Considers each operation attached to those formula IDs.
3. Includes only public functions or static methods with a resolvable formula mapping and an allowed QuantiFi package import path.
4. Requires every input parameter and return type to have an SDK-declared lossless serializable representation supported by the MCP adapters.
5. Emits explicit static imports and direct function/method calls into the ignored file `src/adapters/quanti-fi/generated-executors.ts`.
6. Refreshes `docs/FORMULA_EXECUTION_COVERAGE.md`, an auditable summary of executable and excluded SDK operations.

The generated file is ignored by Git because it is reproducible from the exact installed SDK dependency. `npm run typecheck`, `npm test`, and `npm run build` regenerate it before running. Generated direct SDK calls are typechecked against the installed SDK declarations, so renamed or removed public members cause the build to fail.

## Supported wire values

| SDK value | MCP wire representation |
|---|---|
| QuantiFi Decimal / DecimalInput | Decimal string |
| MajikMoney | Exact object `{ "__type": "MajikMoney", "amount": "<minor-unit-integer-string>", "currency": "<ISO-4217>" }`; the amount is a canonical integer string in minor currency units |
| BigInt | Canonical base-10 integer string |
| UnitDefinition | Explicit unit ID, symbol, SI dimension vector, decimal-string scale/offset and affine flag; reconstructed through the SDK unit constructor |
| Quantity | Decimal-string value plus an explicit UnitDefinition; reconstructed through the SDK quantity constructor |
| DateOnly | `YYYY-MM-DD` string |
| Date | Timezone-qualified ISO 8601 timestamp |
| String/number enum | Exact declared enum value |
| Arrays | Bounded JSON arrays using the declared element schema |
| Heterogeneous tuples / overlapping unions | Excluded when the upstream catalogue does not preserve positional or discriminating type information |
| Structured objects | Bounded JSON objects with declared fields; unknown fields rejected |
| JSON-compatible records | Bounded plain JSON data, without prototypes, accessors, or executable values |

No Decimal or BigInt value is silently converted through JavaScript `number`. The input adapter hydrates wire values into the SDK's actual Decimal, money, BigInt, date, and supported structured runtime values before calling the SDK.

## Pricing example: target an 80% gross margin

The pricing domain uses stable formula IDs and operation IDs from the upstream SDK catalogue. For the target gross-margin price calculation:

- Formula ID: `PRICING.TARGET_GROSS_MARGIN`
- Operation ID: `PRICING.TARGET_GROSS_MARGIN.targetGrossMarginPrice`
- SDK parameter: `input` (an object containing `unitCost` and `targetGrossMargin`)

A complete request for a PHP 100.00 unit cost and an 80% target gross margin is:

~~~json
{
  "formulaId": "PRICING.TARGET_GROSS_MARGIN",
  "operationId": "PRICING.TARGET_GROSS_MARGIN.targetGrossMarginPrice",
  "inputs": {
    "input": {
      "unitCost": {
        "__type": "MajikMoney",
        "amount": "10000",
        "currency": "PHP"
      },
      "targetGrossMargin": "0.8"
    }
  }
}
~~~

The `inputs` object must use the SDK parameter name `input`; its fields belong inside `inputs.input`. `operationId` is distinct from `formulaId`. It can be omitted for a formula with exactly one executable operation, but when supplied it must match the complete operation ID exactly.

The amount `10000` is PHP minor units (₱100.00), not a major-unit amount. The SDK returns ₱500.00, which gives ₱400.00 gross profit and an 80% gross margin before any costs not included in the supplied unit cost. An 80% gross margin corresponds to a 400% markup on cost. Gross margin is not the same as net profit margin: include applicable overhead, payment fees, platform costs, fulfillment, taxes, and other costs in the costing model before treating the result as a final business price.

Use `quanti_fi_describe_formula` to obtain the current descriptor and request template instead of inventing or abbreviating IDs. The description response includes the operation's exact parameter names and a copyable request shape.

## Grouped formula IDs

Some formula descriptors represent a family of SDK operations. In that case, `quanti_fi_describe_formula` returns multiple operation descriptors. Call `quanti_fi_calculate` with both:

~~~json
{
  "formulaId": "FORMULA.FAMILY.ID",
  "operationId": "EXACT.OPERATION.ID",
  "inputs": {
    "value": "1"
  }
}
~~~

The names above are illustrative; use the IDs and parameter names returned by the actual QuantiFi catalogue. If a formula has multiple registered operations and `operationId` is omitted, the server asks the caller to select the intended operation.

## Complete catalogue discovery

The upstream catalogue is the source of truth for every formula ID, domain, implementation state, validation state, operation binding, and wire-type contract. The MCP exposes the full catalogue rather than only the executable subset:

- `quanti_fi_list_domains` reports every domain by default, including mathematical foundations, shared infrastructure, and cross-cutting capabilities, with total and per-status formula counts.
- `quanti_fi_list_formulas` enumerates all descriptors without requiring a search term. Use an exact domain/status/validation/compatibility filter and bounded `offset`/`limit` pagination to inspect the whole catalogue.
- `quanti_fi_search_formulas` remains optimized for finding implemented formulas by concept; explicit status filters can search other catalogue states.
- `quanti_fi_describe_formula` can inspect any known formula ID. Planned, in-progress, and deferred descriptors are returned as metadata only and are not presented as executable.

`quanti_fi_get_info` distinguishes the full catalogue inventory, implemented formula operations, and the actual generated executor counts. This prevents discoverable metadata from being mistaken for supported calculation capability.

## Batch calculations

`quanti_fi_calculate_batch` accepts one to five independent calculation requests using the same exact formulaId, optional operationId, and parameter-keyed inputs as `quanti_fi_calculate`. The server processes items sequentially in caller order. Each item returns its index, success state, and either a calculation result or a controlled error. One invalid or non-executable item does not discard successes or prevent later items from running.

Batch execution is deliberately not a transaction, shared-state session, dependency graph, or vectorized operation. It does not relax the per-calculation input, output, time, worker, or concurrency limits. Use separate calls for calculations that depend on another result.

## What remains non-executable

A formula or SDK operation remains discoverable but not callable when it is:

- planned, in-progress, or deferred rather than implemented;
- associated with an unresolved formula-to-operation mapping;
- an instance method, constructor, constant, callback, or other non-function/non-static-method declaration;
- marked incompatible with the supported MCP wire boundary;
- based on an opaque or non-serializable input/return type without a reviewed adapter;
- outside the allowed public `@thezelijah/quanti-fi` package import paths.

This means “full SDK coverage” is a coverage target, not a claim that every SDK symbol is a calculation or that unfinished features should be exposed. The generated report records how many operations are eligible and why others are excluded. Add a new adapter only when its wire representation is lossless, bounded, documented, and tested.

## Validation status and professional use

Implementation and independent validation are separate upstream statuses. A formula marked implemented may still be pending independent validation. QuantiFi MCP preserves that status in its response and includes a notice when validation is pending. The generator does not upgrade the SDK's status or claim independent validation.

A passing typecheck or unit test demonstrates software behavior for the tested cases; it does not by itself establish regulatory compliance, audit assurance, accounting-standard compliance, or professional certification.
