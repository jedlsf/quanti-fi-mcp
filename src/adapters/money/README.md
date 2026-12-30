# MajikMoney Adapter

Future adapter for converting the explicit MCP money wire format into `@thezelijah/majik-money` instances and serializing money results.

This adapter is not implemented or imported by the discovery phase. Add the MajikMoney runtime dependency only when typed calculation execution is introduced. Values must use decimal amount strings and explicit currency codes. No implicit currency conversion is allowed; never route money through JavaScript floating-point values.
