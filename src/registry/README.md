# Registry Layer

The registry owns exact lookup from explicitly approved stable formula IDs to typed executor wrappers. It is not a formula catalogue and must not duplicate equations, assumptions, formula input/output metadata, or public API references.

## Phase 4 foundation

- createRegisteredFormulaExecutor() captures one typed implementation and its formula-specific parser.
- The wrapper exposes only an unknown input boundary and always parses before invoking the typed implementation.
- createFormulaExecutorRegistry() creates a private, read-only Map with exact ID lookup and duplicate-ID rejection.
- The registry is empty unless trusted application code explicitly supplies entries.
- Catalogue discovery never populates this registry.

This phase adds no formula registrations and connects no registry to MCP tools. Phase 5 may register only reviewed public QuantiFi operations after formula-specific input validation and direct-SDK parity tests. Unknown IDs fail closed. Never use reflection, dynamic imports, user-controlled method names, or property paths.
