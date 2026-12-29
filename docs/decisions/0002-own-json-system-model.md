# 0002: Use our own JSON system model

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Extraction, tours and views need one shared representation of the system.

## Decision

We define our own JSON system model: nodes and edges with code locations.

## Alternatives

- SysML v2 as the core model: deferred, at most a later export. LLM generation of SysML v2 is also error-prone (best model 62% SysM-F1 in one study cited in the concept).

## Consequences

- We own the schema and its versioning.
- The schema still has to be drafted.
