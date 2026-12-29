# 0001: Derive structure from code, keep human knowledge in an overlay

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Manually maintained diagrams drift away from the code. Intent and rationale, however, cannot be extracted from code. MBSE offers a useful pattern: one model, many views, with traceability and drift detection.

## Decision

Structure is always derived from code. Human knowledge (intent, rationale, scenes) lives in a separate overlay that references code elements.

## Alternatives

- Manually maintained diagrams: an explicit non-goal.

## Consequences

- Re-extraction never overwrites human knowledge.
- The overlay needs element IDs that survive refactoring, or a way to detect broken references. How to do this is open (O18).
