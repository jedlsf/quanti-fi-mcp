# Serialization Adapter

Owns conversion of SDK results into JSON-compatible MCP output. Decimal serializes as a decimal string; MajikMoney as amount string plus currency code; BigInt as a base-10 string; dates as explicit ISO values; units remain explicit. Unknown class instances and unsupported values are rejected, not implicitly stringified.

Do not place raw inputs or outputs in logs.
