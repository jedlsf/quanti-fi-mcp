# Architecture

## Purpose

QuantiFi MCP connects the public QuantiFi SDK to MCP clients. It exposes upstream formula metadata and a generated, compatibility-filtered calculation surface. It is not a formula engine, accounting ledger, market-data source, or financial-policy selector.

The primary rule is simple: **QuantiFi owns the formulas and their meaning; this repository owns the safe MCP connection to those formulas.**

## System overview

~~~text
MCP client
   |
   +-- Streamable HTTP (/mcp)
   +-- local stdio (default)
          |
          v
     MCP tool handlers
          |
          v
    Application services
       |          |
       |          +-- Static executor registry
       |                    |
       |                    v
       |             Calculation supervisor
       |                    | JSON IPC
       |                    v
       |             Fresh child process
       |                    |
       |                    v
       |             Static QuantiFi operation
       |
       +-- Catalogue port
                  |
                  v
          QuantiFi catalogue adapter
                  |
                  v
          Published QuantiFi SDK
~~~

MajikMoney is used only for currency-bearing values. It has a dedicated adapter and is not mixed with general numeric values.

## Main responsibilities

### MCP transport and tools

The transport accepts MCP protocol requests. Tool handlers validate the tool input and call application services. They do not contain financial formulas or direct SDK member selection logic.

### Application services

The catalogue service reads the upstream catalogue, checks its schema version, and implements discovery use cases. The calculation service checks formula status and registration compatibility, validates inputs, applies execution limits, and shapes the result.

### QuantiFi adapter

This is the only application layer allowed to import QuantiFi. It provides the catalogue port, value adapters, and generated static wrappers around approved SDK operations. A build-time generator reads the upstream catalogue and emits direct imports/calls into an ignored TypeScript file; runtime catalogue metadata never selects a method or import.

### MajikMoney adapter

This is the only application layer allowed to import MajikMoney. Currency values use a supported ISO currency code and an exact integer amount in minor units.

### Registry

The registry is a trusted build artifact generated from implemented catalogue descriptors. Each entry contains a formula ID, operation ID, exact public SDK operation identity, ordered input fields, a wire-value parser, and a statically selected handler. Multiple operations may share one formula ID; calls must identify the intended operation.

## Discovery flow

1. An MCP client calls a discovery tool.
2. The tool validates the request with a strict schema.
3. The catalogue service confirms that the installed catalogue schema is supported.
4. The QuantiFi adapter reads canonical metadata from the public catalogue API.
5. Only descriptors marked `implementationStatus: "implemented"` are discoverable.
6. The service returns the upstream validation state without changing or interpreting it.

Search and description do not imply that a formula can be executed.

## Calculation flow

1. The client supplies an exact formula ID, an optional operation ID for grouped formulas, and an inputs object.
2. The service normalizes the inputs to bounded JSON and enforces the 16 KiB calculation-input limit.
3. It resolves the canonical upstream descriptor and checks that the formula is implemented.
4. It resolves the exact formula/operation pair in the generated static executor registry. If a formula maps to multiple operations, the caller must supply operationId.
5. It checks supported operation compatibility, resolvable mapping, public API identity, parameter order, and serializability against the live descriptor.
6. It preserves the SDK validation status. Pending operations are explicitly registered with a rationale and the pending state is disclosed in the result.
7. The formula-specific parser validates the input shape.
8. A shared process-wide gate admits at most four concurrent calculations.
9. A fresh child process receives only the formula ID, operation ID, and normalized JSON inputs.
10. The parent enforces a 2,500 ms wall-clock deadline, including process startup and IPC, and terminates the worker on timeout or protocol failure.
11. The child resolves the exact formula/operation pair through its statically imported registry and calls the public QuantiFi function or static method.
12. The parent validates the response, enforces the aggregate output limit, serializes the result, and releases the execution slot.

The caller cannot choose an import path, module, export, member name, expression, or process command.

## Precision and data boundaries

- Decimal values use bounded decimal strings and QuantiFi's public numeric API.
- MajikMoney amounts use integer minor-unit strings and explicit currency codes.
- BigInt values use canonical signed base-10 strings.
- Date-only values are validated as calendar dates.
- Date-times require an explicit timezone and no more than millisecond precision.
- Unit and quantity values preserve SI dimensions, conversion scale, offset, affine state, and Decimal coefficients.
- Generic MCP serialization rejects unsupported class instances, cycles, sparse arrays, accessors, hidden properties, and resource-limit violations.

Financial decimal strings are never routed through JavaScript `number`.

## HTTP lifecycle

The Streamable HTTP service is sessionless. Each MCP POST request creates a fresh MCP server and transport, while catalogue/calculation services and the execution gate are shared for the lifetime of the HTTP listener.

- `/healthz` reports a minimal liveness response.
- `/readyz` reports whether the listener is ready and returns 503 during shutdown.
- Only those two fixed probe paths bypass Host/Origin validation.
- All MCP and other application routes retain Host/Origin checks.
- Request bodies are bounded before JSON parsing.
- Rate limiting uses the direct socket peer by default; arbitrary forwarded IP headers are never trusted. A proxy identity header is accepted only when explicitly configured and overwritten by a trusted ingress layer that blocks direct access.
- Completion logs contain only operational metadata and exclude request contents, financial values, credentials, headers, remote IP addresses, and stack traces.\n- Public Cloud Run uses an external HTTPS load balancer and Cloud Armor; Cloud Run ingress is restricted to load-balancer traffic. The load balancer overwrites the configured client-IP header, and the app validates it before using it as the secondary rate-limit identity.
- Shutdown withdraws readiness, stops new connections, closes idle sockets, drains active work, and force-closes remaining connections after a bounded period.

## Dependency direction

~~~text
server/transport -> server/tools -> application -> ports and adapters -> public SDK APIs
~~~

The important ownership rules are:

| Area | Owns |
|---|---|
| `src/core` | Transport-neutral JSON types and integration errors. |
| `src/config` | Validated environment settings and version constants. |
| `src/adapters/quanti-fi` | QuantiFi imports, catalogue mapping, value hydration, static SDK wrappers. |
| `src/adapters/money` | MajikMoney imports and exact currency conversion. |
| `src/adapters/serialization` | Bounded recursive JSON-safe conversion. |
| `src/application` | Catalogue and calculation use cases. |
| `src/registry` | Explicit formula-to-executor registrations. |
| `src/server` | MCP tool schemas and transport lifecycle. |
| `src/security` | Request, rate, and execution boundary controls. |
| `src/observability` | Allowlisted structured operational logs. |

## Explicit non-goals

The current service does not provide live market prices, brokerage, trading, custody, payment processing, accounting ledgers, automatic tax or accounting policy selection, user accounts, persisted calculation history, or arbitrary user code execution. It does not claim to provide professional financial, tax, legal, or accounting advice.
