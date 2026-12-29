# QuantiFi MCP

**Financial Intelligence & Mathematical Computation**

QuantiFi MCP is a planned public Model Context Protocol server that makes the real calculation capabilities of [QuantiFi](https://github.com/jedlsf/quanti-fi) available to ChatGPT and other MCP-compatible clients.

It is an integration layer, not another formula engine.

> **Current status:** Initial architecture and scaffold. MCP transport, formula catalogue integration and calculation tools are not yet implemented. This repository is not yet a live calculation service.

## Product principles

- QuantiFi is the calculation source of truth. Invoke public SDK APIs; do not duplicate formulas.
- Discover before execution. Resolve an exact formula contract before calling it.
- Precision is correctness. Preserve Decimal, MajikMoney and BigInt values across JSON.
- Fail closed. Only explicitly registered, executable formulas may run.
- Honest coverage. Implemented, validated, planned and deferred states remain distinct.
- Bound every boundary. Enforce payload, depth, collection, request-rate and execution limits.
- Stateless by default. Do not retain calculation inputs or outputs.

## Planned MCP tools

1. **quanti_fi_get_info** — server and SDK compatibility information.
2. **quanti_fi_list_domains** — supported financial and mathematical domains.
3. **quanti_fi_search_formulas** — formula discovery from upstream metadata.
4. **quanti_fi_describe_formula** — exact inputs, outputs, conventions and assumptions.
5. **quanti_fi_calculate** — execute an explicitly registered QuantiFi formula.

These are planned contracts, not currently registered tools. See [API_REFERENCE.md](API_REFERENCE.md).

## Coverage target

The target is every public capability documented by QuantiFi: 18 financial domains, 20 mathematical foundations, and the cross-cutting Tax capability. The MCP service will expose only formulas whose upstream catalogue status permits execution.

## Technology

TypeScript ESM, strict compiler settings, official MCP TypeScript SDK v2, Streamable HTTP, Zod 4, Vitest, the published QuantiFi SDK and MajikMoney. Google Cloud Run is the target hosting platform.

## Development

Use a Node.js version supported by the QuantiFi package.

    npm install
    npm run check

Vitest commands:

    npm test
    npm run test:watch

The first scaffold includes tested environment parsing and integration error types. Later milestones add server transport and formula execution.

## Documentation

- [API Reference](API_REFERENCE.md)
- [Agent Instructions](AGENTS.md)
- [Masterplan](MASTERPLAN.md)
- [Roadmap](ROADMAP.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Documentation Index](docs/README.md)
- [Architecture and exact folder map](docs/architecture/REPOSITORY_STRUCTURE.md)

## Upstream dependency

- SDK repository: https://github.com/jedlsf/quanti-fi
- Package: @thezelijah/quanti-fi
- Current integration prerequisite: a separate upstream change is needed to publish the machine-readable formula catalogue API.

## License

Apache-2.0. The package and public release metadata will be finalized before the first public deployment.
