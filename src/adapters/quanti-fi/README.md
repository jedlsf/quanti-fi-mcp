# QuantiFi SDK Adapter

The only runtime import boundary for @thezelijah/quanti-fi.

The catalogue adapter consumes the public @thezelijah/quanti-fi/catalog subpath from SDK version 0.2.0. It exposes the immutable formula catalogue, domain taxonomy, exact descriptor lookup, and search through an application-owned port. It does not transform formula definitions or maintain a local catalogue.

## Typed value adapters

values.ts owns QuantiFi-specific wire conversion for:

- QuantiFi Decimal values through the public /numeric subpath and toDecimal().
- Date-only values through parseDateOnly().
- Timezone-qualified ISO 8601 date-times, rejecting more than millisecond precision.
- Unit definitions and quantities through the public /units subpath and its createUnit() / createQuantity() constructors.

Decimal values cross the wire only as strings. Unit scale and offset coefficients are also strings; dimensions stay explicit; the affine flag is verified against the offset. Do not add MajikMoney imports here or reconstruct any SDK type through internal package paths.

## Statically selected operations

executors.ts is the only source file that calls the QuantiFi calculation namespace for MCP execution. It statically imports BasicFinance and wraps only:

- BasicFinance.cagr
- BasicFinance.percentageChange
- BasicFinance.ratio
- BasicFinance.discountFactor

The application registry binds stable formula IDs to those operation wrappers through strict parsers. The calculation service verifies the current upstream descriptor against the exact registered API identity and ordered parameters before invocation.

Do not add arbitrary member lookup, reflection, dynamic imports, user-controlled operation selection, CLI process spawning, or catalogue-derived executable registrations here.

The application and server layers must not import QuantiFi directly. Do not import package-internal src or dist paths, scrape documentation at runtime, or use catalogue method references for dynamic dispatch.
