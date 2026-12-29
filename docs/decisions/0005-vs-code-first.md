# 0005: VS Code is the first IDE

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The tool should work where developers read code. Supporting several IDEs at once would spread the effort.

## Decision

VS Code is the first IDE.

## Alternatives

- JetBrains and Visual Studio: later.

## Consequences

- LSP data is available through VS Code commands, but only inside the IDE. If extraction must also run in CI or through MCP, we need our own LSP client or SCIP earlier (O5).
- The player must work inside a webview: `postMessage` communication, a Content Security Policy, bundled scripts.
- The first video prototype does not depend on VS Code.
