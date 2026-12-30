# Serialization Adapter

The serialization adapter is the single boundary for converting supported runtime values into JSON-compatible MCP content.

## Supported runtime values

| Runtime value | Wire value |
|---|---|
| QuantiFi Decimal | Finite decimal string; never a JSON number. |
| MajikMoney | Object with __type "MajikMoney", amount as an integer minor-unit string, and an explicit currency code. |
| BigInt | Canonical signed base-10 integer string. |
| JavaScript Date | UTC ISO 8601 string with millisecond precision. |
| Plain JSON object / array | Recursively serialized JSON value. |
| QuantiFi quantity | Explicit decimal value plus full unit definition; use the typed quantity adapter when rehydration is required. |

Date-only values, unit definitions and quantities have explicit validation and reconstruction functions in the QuantiFi adapter. Structured forecast, assumption and scenario values remain ordinary JSON objects and are not implicitly rehydrated into classes.

## Fixed resource limits

- Maximum nesting depth: 32.
- Maximum visited nodes: 10,000.
- Maximum collection length or object property count: 1,000.
- Maximum general string length: 65,536 characters.
- Maximum BigInt text length: 1,024 characters.
- Decimal length follows QuantiFi's public MAX_DECIMAL_INPUT_LENGTH limit (1,024).

The serializer rejects undefined values, symbols, functions, non-finite and negative-zero numbers, sparse arrays, accessors, cycles, symbol-keyed properties, non-plain object instances, and values beyond the limits. It does not call arbitrary toJSON methods or stringify unknown objects.

Invalid inputs raise stable QuantiFiMcpError values. Error messages do not include financial values or raw payloads. Do not log raw inputs or outputs.
