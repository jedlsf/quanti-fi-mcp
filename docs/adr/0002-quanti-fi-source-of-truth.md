# ADR 0002: QuantiFi Owns Formula Metadata and Implementations

- Status: Accepted
- Date: 2026-12-30

## Context

The MCP service needs full SDK coverage without cloning formula definitions. The reviewed public QuantiFi package API documents the QuantiFi façade and subpaths but does not yet provide a documented machine-readable formula catalogue.

## Decision

QuantiFi owns formula IDs, domains, descriptors, assumptions, conventions, input/output metadata and implementation/validation status. MCP owns only wire adapters and an explicit static executor registry that maps approved IDs to public SDK methods.

A separate upstream QuantiFi PR must add and test the catalogue API before live formula discovery and execution.

## Consequences

Do not scrape Markdown at runtime. Do not guess signatures. Do not reflect arbitrary properties. Missing catalogue metadata blocks execution.
