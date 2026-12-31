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

1. Reads formula descriptors whose upstream implementation status is \`implemented\`.
2. Considers each operation attached to those formula IDs.
3. Includes only public functions or static methods with a resolvable formula mapping and an allowed QuantiFi package import path.
4. Requires every input parameter and return type to have an SDK-declared lossless serializable representation supported by the MCP adapters.
5. Emits explicit static imports and direct function/method calls into the ignored file \`src/adapters/quanti-fi/generated-executors.ts\`.
6. Refreshes \`docs/FORMULA_EXECUTION_COVERAGE.md\`, an auditable summary of executable and excluded SDK operations.

The generated file is ignored by Git because it is reproducible from the exact installed SDK dependency. \`npm run typecheck\`, \`npm test\`, and \`npm run build\` regenerate it before running. Generated direct SDK calls are typechecked against the installed SDK declarations, so renamed or removed public members cause the build to fail.

## Supported wire values

| SDK value | MCP wire representation |
|---|---|
| QuantiFi Decimal / DecimalInput | Decimal string |
| MajikMoney | Object with \`__type: "MajikMoney"\`, canonical minor-unit string, and currency code |
| BigInt | Canonical base-10 integer string |
| UnitDefinition | Explicit unit ID, symbol, SI dimension vector, decimal-string scale/offset and affine flag; reconstructed through the SDK unit constructor |
| Quantity | Decimal-string value plus an explicit UnitDefinition; reconstructed through the SDK quantity constructor |
| DateOnly | \`YYYY-MM-DD\` string |
| Date | Timezone-qualified ISO 8601 timestamp |
| String/number enum | Exact declared enum value |
| Arrays | Bounded JSON arrays using the declared element schema |
| Heterogeneous tuples / overlapping unions | Excluded when the upstream catalogue does not preserve positional or discriminating type information |
| Structured objects | Bounded JSON objects with declared fields; unknown fields rejected |
| JSON-compatible records | Bounded plain JSON data, without prototypes, accessors, or executable values |

No Decimal or BigInt value is silently converted through JavaScript \`number\`. The input adapter hydrates wire values into the SDK's actual Decimal, money, BigInt, date, and supported structured runtime values before calling the SDK.

## Grouped formula IDs

Some formula descriptors represent a family of SDK operations. In that case, \`quanti_fi_describe_formula\` returns multiple operation descriptors. Call \`quanti_fi_calculate\` with both:

~~~json
{
  "formulaId": "FORMULA.FAMILY.ID",
  "operationId": "EXACT.OPERATION.ID",
  "inputs": {
    "value": "1"
  }
}
~~~

The names above are illustrative; use the IDs and parameter names returned by the actual QuantiFi catalogue. If a formula has multiple registered operations and \`operationId\` is omitted, the server asks the caller to select the intended operation.

## What remains non-executable

A formula or SDK operation remains discoverable but not callable when it is:

- planned, in-progress, or deferred rather than implemented;
- associated with an unresolved formula-to-operation mapping;
- an instance method, constructor, constant, callback, or other non-function/non-static-method declaration;
- marked incompatible with the supported MCP wire boundary;
- based on an opaque or non-serializable input/return type without a reviewed adapter;
- outside the allowed public \`@thezelijah/quanti-fi\` package import paths.

This means “full SDK coverage” is a coverage target, not a claim that every SDK symbol is a calculation or that unfinished features should be exposed. The generated report records how many operations are eligible and why others are excluded. Add a new adapter only when its wire representation is lossless, bounded, documented, and tested.

## Validation status and professional use

Implementation and independent validation are separate upstream statuses. A formula marked implemented may still be pending independent validation. QuantiFi MCP preserves that status in its response and includes a notice when validation is pending. The generator does not upgrade the SDK's status or claim independent validation.

A passing typecheck or unit test demonstrates software behavior for the tested cases; it does not by itself establish regulatory compliance, audit assurance, accounting-standard compliance, or professional certification.
