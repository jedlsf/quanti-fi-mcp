# Registry Layer

The registry owns exact lookup from explicitly approved stable formula IDs to typed executor wrappers. It is not a formula catalogue and must not duplicate equations, assumptions, formula input/output metadata, or public API references.

## Phase 4 foundation

- createRegisteredFormulaExecutor() captures one typed implementation and its formula-specific parser.
- The wrapper exposes only an unknown input boundary and always parses before invoking the typed implementation.
- createFormulaExecutorRegistry() creates a private, read-only Map with exact ID lookup and duplicate-ID rejection.
- Catalogue discovery never populates the registry.

## Phase 5 execution policy

- Each registration declares a stable formula ID, exact public API identity, ordered required parameter names, parser, validation policy, and statically imported implementation.
- The runtime checks that the upstream descriptor is implemented, exact-mapped, directly serializable, and still matches the registered public API and parameter order.
- The default validation policy is validated-only.
- allow-pending is an explicit per-registration opt-in and requires a 20–500 character review rationale. The calculation result always discloses that independent validation remains pending.
- The default registry currently contains four scalar BasicFinance operations. Everything else remains discovery-only.
- Duplicate IDs, unregistered IDs, metadata drift, unsupported shapes, and failed input parsing fail closed.

Never derive executable handlers from catalogue metadata. Never use reflection, dynamic imports, user-controlled method names, property paths, expression evaluation, or the Commander CLI.
