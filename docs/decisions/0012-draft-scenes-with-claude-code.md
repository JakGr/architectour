# 0012: Draft scenes with the Claude Code CLI

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Writing a scene by hand takes long. An LLM can draft it, as long as facts are checked ([0003](0003-llm-only-explains.md)).

## Decision

`npm run draft` calls the Claude Code CLI in its non-interactive mode, so drafting runs without manual steps.

## Alternatives

- **Claude API:** also automatic, but needs an API key, separate billing and probably another package.
- **Asking Claude in an interactive session:** no code to maintain, but not automatic.

## Consequences

- Users need Claude Code and a login. Their usage limits apply.
- The analysed code is sent to Anthropic. This must be acceptable for the project in question.
- Claude runs without tools, settings and MCP servers, so text in the analysed code cannot make it act.
- The LLM sits behind the `Ask` type, so another way to call it can replace the CLI.
- Answers differ between runs. Only the checks after it are deterministic.
