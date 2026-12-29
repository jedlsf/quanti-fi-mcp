# Security Policy

Do not publish exploit details, proof-of-concept payloads, credentials or private financial data in public issues. Use GitHub private vulnerability reporting when enabled. If unavailable, contact the maintainer through the repository owner's verified public contact channel and provide only the minimum reproduction details.

Security scope includes MCP transport, formula routing, malformed or oversized data, numerical resource exhaustion, serialization precision, error/log redaction, dependencies and container configuration.

The service treats every request as untrusted, executes only registered QuantiFi methods, applies bounded resources and does not persist calculation payloads by default. See docs/architecture/SECURITY_MODEL.md.

Coordinate remediation and disclosure timing with the maintainer. Do not test production or third-party systems without authorization.
