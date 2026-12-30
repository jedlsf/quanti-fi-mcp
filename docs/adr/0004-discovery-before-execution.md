# ADR 0004: Discovery Before Calculation Execution

- Status: Accepted
- Date: 2026-12-30

## Context

QuantiFi 0.2.0 publishes a versioned machine-readable formula catalogue. The MCP service can make this metadata useful immediately, but a catalogue descriptor is not an invocation contract. It may refer to operations with structured types, instance methods, adapter requirements, unsupported wire shapes, or validation still pending.

The QuantiFi Commander CLI is an independent terminal adapter. Spawning it from a hosted MCP server would introduce process and output-parsing behavior and would not provide the typed boundary required for public calculation execution.

## Decision

This phase provides only read-only discovery tools backed by the upstream catalogue. It does not register a calculation tool. Only descriptors marked implemented are surfaced, while independent validation state is preserved without inference.

Calculation execution requires a later phase with an explicit static typed executor registry, formula-specific validation, lossless numeric/money/date/unit adapters, resource bounds, and direct-SDK parity tests. MCP calls public QuantiFi APIs in-process; it does not spawn the Commander CLI or dispatch from descriptor method names.

## Consequences

The discovery service is usable without exposing unreviewed execution paths. A subsequent execution phase can be built and reviewed separately without changing the catalogue source of truth or discovery contracts.

## References

- https://github.com/jedlsf/quanti-fi
- https://github.com/jedlsf/quanti-fi/blob/main/CLI_README.md
