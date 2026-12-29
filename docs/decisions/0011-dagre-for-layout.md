# 0011: Compute the layout with dagre

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Positions set by hand do not scale to other repos. The layout is computed once per feature ([0008](0008-one-layout-per-feature.md)). This answers O12.

## Decision

dagre places the elements and routes the arrows. Our own code then searches free places for the text boxes, because dagre knows nothing about them. There are no layout files any more.

## Alternatives

- **ELK (elkjs):** more layout options, but about 8 MB instead of 1.4 MB, and licensed under EPL-2.0 or GPL-3.0 instead of MIT.
- **Own layout algorithm:** no dependency, but more code to maintain and probably weaker results.
- **D2 engines:** named in O12, not evaluated.

## Consequences

- A scene needs no manual positions, and the same scene always gets the same layout.
- Positions cannot be corrected by hand. If that becomes necessary, the scene format needs a way to say so.
- Large scenes get a larger canvas, so everything looks smaller. Beyond a factor of 1.5 the export refuses the scene.
