# MCP Server

Owns protocol registration, server construction, and transport lifecycle.

## Registered tools

- tools/catalog-tools.ts registers four read-only catalogue tools.
- tools/calculation-tools.ts registers the single quanti_fi_calculate tool and delegates to the calculation service.
- create-server.ts composes the catalogue service, explicit executor registry, calculation service, and tool registrations.
- transport/http.ts provides stateless Streamable HTTP and GET /healthz.
- transport/stdio.ts provides local stdio for desktop and development clients.
- main.ts selects the configured transport.

The calculation handler contains no formula logic and never selects an SDK member from a caller-supplied string. All formula behavior and static SDK imports live behind the application and QuantiFi adapter boundaries.
