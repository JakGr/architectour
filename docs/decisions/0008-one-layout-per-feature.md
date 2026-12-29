# 0008: Compute the layout once per feature

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Viewers build a mental map of a diagram. Moving nodes between scenes destroys it.

## Decision

The layout is computed once for all elements of a feature. Scenes only fade in, fade out or highlight elements.

## Alternatives

- Re-layout per scene: rejected because it breaks the mental map.

## Consequences

- All elements used in any scene must be known before layout.
- Early scenes may show empty space reserved for later elements. Camera zoom can compensate.
- The layout engine is still open (O12).
