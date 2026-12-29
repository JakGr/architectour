# 0004: Decouple player and extractor through JSON formats

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

There will be several extractors (LSP, Tree-sitter, SCIP) and several hosts (VS Code, CI, MCP, standalone HTML, MP4 export).

## Decision

Player and extractor communicate only through JSON formats: the system model and the tour/scene JSON.

## Alternatives

None recorded.

## Consequences

- The video prototype can start with handwritten scene JSON, before any extractor exists.
- The schemas become the central contract and need validation and versioning.
