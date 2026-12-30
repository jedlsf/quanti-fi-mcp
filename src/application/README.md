# Application Layer

Owns transport-neutral QuantiFi discovery use cases.

- `catalog/catalog-port.ts` defines the typed metadata boundary consumed by application services.
- `catalog/catalog-service.ts` enforces the supported upstream schema and implements info, domain listing, search, and exact formula description.

The application layer does not import MCP SDK types or QuantiFi packages. It does not execute formulas.
