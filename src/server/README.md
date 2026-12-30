# MCP Server

Owns protocol registration, server construction, and transport lifecycle.

## Implemented

- `create-server.ts` registers four read-only catalogue tools.
- `tools/catalog-tools.ts` owns strict MCP input schemas and safe structured responses.
- `transport/http.ts` provides stateless Streamable HTTP and `GET /healthz`.
- `transport/stdio.ts` provides local stdio for desktop and development clients.
- `main.ts` selects the configured transport.

No formula execution tool is registered in this phase. Handlers delegate to application services and do not contain QuantiFi formula logic.
