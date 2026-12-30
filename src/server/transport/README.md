# Transport Layer

Owns MCP transport lifecycle and protocol delivery.

- `http.ts` exposes stateless Streamable HTTP, exact Host/Origin guards, bounded request-body parsing, a health route, and per-peer rate limiting.
- `stdio.ts` connects the read-only MCP server to the official SDK stdio transport for local clients.
- `main.ts` selects the configured transport and handles process shutdown.

Transport modules do not import QuantiFi directly or contain catalogue business logic.
