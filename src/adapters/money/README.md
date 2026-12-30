# MajikMoney Adapter

This adapter is the only runtime owner of @thezelijah/majik-money conversion.

## Wire contract

The JSON shape is an object with:
- __type: "MajikMoney"
- amount: a canonical integer string in minor currency units
- currency: a supported ISO 4217 currency code

For example, amount "123456" in PHP represents 123456 centavos, not 123456 pesos. This matches MajikMoney.toJSON().

- Numeric JSON amounts, non-canonical integer forms, inherited currency keys, unknown fields, and accessor-backed fields are rejected.
- Amount text is limited to 1,024 characters.
- Rehydration uses MajikMoney.parseFromJSON(); serialization uses toMinorString() and the explicit currency code.
- No conversion uses JavaScript number, and no FX or currency conversion is inferred.

The adapter depends directly on @thezelijah/majik-money@2.2.0. This foundation does not register formula executors or expose a calculation tool.
