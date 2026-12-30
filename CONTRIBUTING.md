# Contributing

Thank you for helping improve QuantiFi MCP. Contributions should preserve the upstream QuantiFi SDK as the single source of truth for formulas and numerical behavior.

## Set up the project

Requirements: Node.js `^22.12.0 || ^24.0.0 || >=26.0.0`.

~~~powershell
git clone https://github.com/jedlsf/quanti-fi-mcp.git
cd quanti-fi-mcp
npm ci
npm run check
~~~

Build and start the server:

~~~powershell
npm run build
npm start
~~~

The default local endpoint is `http://127.0.0.1:8080/mcp`. For stdio, set `MCP_TRANSPORT=stdio` before starting the server.

See [Installation Guide](INSTALLATION_GUIDE.md) for client setup and examples.

## Project layout

| Folder | Responsibility |
|---|---|
| `src/core` | Shared JSON types and stable errors. |
| `src/config` | Validated runtime configuration and version constants. |
| `src/adapters/quanti-fi` | The only QuantiFi import boundary; catalogue, value, and static operation adapters. |
| `src/adapters/money` | The only MajikMoney import and currency conversion boundary. |
| `src/adapters/serialization` | Bounded recursive conversion to JSON-safe MCP values. |
| `src/application` | Catalogue discovery and calculation use cases. |
| `src/registry` | Explicit formula-ID-to-executor registry. |
| `src/server` | MCP tool registration and HTTP/stdio transports. |
| `src/security` | Request body, rate-limit, and transport boundary controls. |
| `src/observability` | Allowlisted structured operational logs. |
| `tests` | Unit, integration, contract, security, and adversarial tests. |
| `scripts` | Local and hosted smoke-test/deployment automation. |
| `deploy` | Declarative Cloud Run service configuration. |
| `docs` | Public architecture, deployment, and release guidance. |

The dependency direction is transport → tools → application → adapters → public SDK APIs. Do not create alternate imports or circular dependencies.

## Code expectations

- TypeScript ESM with strict compiler options.
- No inferred `any`; prefer `unknown` for untrusted inputs.
- Preserve `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- Use only documented public QuantiFi and MajikMoney APIs.
- Do not copy formulas or create a second formula catalogue.
- Do not add an executor from catalogue metadata automatically.
- Keep numeric financial inputs as decimal strings.
- Use MajikMoney for currency amounts.
- Do not infer financial assumptions or business policy.
- Keep errors stable and diagnostics redacted.
- Keep modules focused and avoid duplicated helper logic.

## JSDoc and developer experience

Every exported class, type, interface, constant, function, and public method must have a useful JSDoc comment. Public interface properties should explain their meaning, accepted values, units, defaults, or constraints where those details are not obvious.

For functions, document parameters and return values. Document thrown errors and security requirements where relevant. Use examples for non-obvious input shapes. A comment that merely repeats the symbol name is not enough.

## Tests

Vitest is the required test runner. Tests must be deterministic and use synthetic, non-sensitive values. Do not make network calls from unit tests.

Before changing behavior:

1. Add or update a focused test that describes the intended behavior.
2. Run the focused test and confirm it catches the regression when practical.
3. Implement the smallest safe change.
4. Run the focused test again.
5. Run the full project check:

~~~powershell
npm run check
~~~

For HTTP, MCP protocol, security, or worker changes, update the matching integration or adversarial tests. For calculation registrations, include strict parser tests and direct parity tests with the same public QuantiFi method.

## Pull requests

Keep each pull request focused on one user-visible change or coherent maintenance goal. Include:

- A plain-language summary and reason for the change.
- Relevant API, security, deployment, and compatibility impact.
- Tests added or updated.
- Exact local verification commands and their results.
- Known limitations or work not performed.

Do not report a test, build, container, deployment, or security scan as passing without fresh output.

## Security

Do not place credentials, exploit payloads, private financial data, or sensitive logs in public issues or pull requests. Follow [SECURITY.md](SECURITY.md) for private vulnerability reporting.
