# MCP Tool Contracts

These are proposed contracts. They are not registered in the initial scaffold. Exact schemas must be verified against the selected MCP SDK v2 API and the upstream QuantiFi catalogue before runtime release.

## Principles

- Few stable tools; coverage comes from the catalogue, not one tool per formula.
- Validate each input against a formula-specific contract.
- Reject unknown fields unless the descriptor explicitly allows them.
- Handlers are thin and delegate to application services.
- Return structured content and concise human-readable output.
- Do not claim professional advice.

## quanti_fi_get_info

Input: empty object.

Output: server name/version, exact QuantiFi package version, catalogue schema version and capabilities.

## quanti_fi_list_domains

Optional inputs: includeFoundations boolean default true; includeTaxCapability boolean default true.

Output derived from upstream catalogue domain metadata, including domain identifier, category, name, summary and executable formula count.

## quanti_fi_search_formulas

Inputs: query string required, maximum 200 characters; optional exact domain ID; executableOnly boolean default true.

Output includes stable ID, name, summary, domain, implementation/validation status and required-input summary.

## quanti_fi_describe_formula

Input: exact formulaId string, maximum 128 characters.

Output includes canonical descriptor, field schemas, bounds, output types, units, currency, assumptions, conventions, public SDK method reference and statuses.

## quanti_fi_calculate

Inputs: exact formulaId and JSON inputs object matching the upstream descriptor.

Output includes formula ID, QuantiFi version, normalized inputs, structured result, units/currency, assumptions/conventions, status and warnings.

Execution rules: static allowlist only, executable upstream status only, public QuantiFi methods only, no arbitrary code or property dispatch, exact decimal strings, MajikMoney for money, BigInt strings, no implicit policy or FX assumptions, no default persistence.

## Wire types

Decimal is a string. Money is an object with amount string and currency code. BigInt is a base-10 string. Date-only is YYYY-MM-DD. Physical quantity is a value string plus unit identifier. Matrices are bounded nested arrays of decimal strings.

JSON numbers are accepted only when a specific contract requires a safe integer or bounded non-financial value.
