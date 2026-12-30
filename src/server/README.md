# MCP Server

Owns protocol registration, server construction, and transport lifecycle.

## Registered tools

- tools/catalog-tools.ts registers four read-only catalogue tools.
- tools/calculation-tools.ts registers the single quanti_fi_calculate tool and delegates to the calculation service.
- create-server.ts composes the catalogue service, explicit executor registry, calculation service, and tool registrations.
- transport/http.ts provides sessionless Streamable HTTP, exact Host/Origin guards, bounded request-body parsing, /healthz and /readyz, per-peer rate limiting, and safe request logs.
- transport/stdio.ts provides local stdio for desktop and development clients.
- main.ts selects the configured transport and coordinates graceful HTTP shutdown.

The HTTP transport constructs a new MCP server and stateless transport for each request, while sharing application services and process-wide execution admission state for the lifetime of the HTTP listener. Readiness is withdrawn before shutdown; active requests are drained within the platform shutdown budget.

The health and readiness endpoints intentionally bypass Host/Origin checks for platform probes and return no internal data. MCP and ordinary application paths retain both guards.

The calculation handler contains no formula logic and never selects an SDK member from a caller-supplied string. All formula behavior and static SDK imports live behind the application and QuantiFi adapter boundaries.
