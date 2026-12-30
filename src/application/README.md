# Application Layer

Owns transport-neutral QuantiFi use cases.

- catalog/catalog-port.ts defines the typed metadata boundary consumed by application services.
- catalog/catalog-service.ts enforces the supported upstream schema and implements info, domain listing, search, and exact formula description.
- execution/default-executors.ts contains the trusted static registrations and strict formula-specific input schemas.
- execution/calculation-service.ts validates the live descriptor against each registration, applies validation policy and resource budgets, invokes the typed wrapper, and serializes the result.

The application layer does not import MCP SDK types or QuantiFi packages directly. QuantiFi SDK imports and operation calls remain inside src/adapters/quanti-fi. The application layer never performs dynamic method lookup.
