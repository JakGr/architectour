# 0010: Analyse TypeScript first, with the compiler API

- **Status:** Accepted
- **Date:** 2026-12-29
- **Scope:** prototype

## Context

The extractor needs a first language (O4) and a way to read code (O5). The concept recommends starting inside VS Code with LSP commands, but the video prototype does not depend on VS Code ([0005](0005-vs-code-first.md)).

## Decision

For the prototype, the extractor analyses TypeScript and uses the TypeScript compiler API. It runs without VS Code.

## Alternatives

- VS Code LSP commands: cover many languages, but only work inside the IDE.
- Own LSP client or SCIP: work outside the IDE and for more languages, but need more setup.

## Consequences

- Extraction can run on the command line, and later in CI.
- Other languages need another extractor. Each one implements the `Extractor` type and returns the same JSON model ([0004](0004-decouple-player-and-extractor.md)).
- We use the API of TypeScript 7 (`typescript/sync`). It differs from the API of older versions, so most existing examples do not apply.
- How to extract code for the VS Code extension is decided later.
