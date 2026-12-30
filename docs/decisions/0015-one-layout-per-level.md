# 0015: One layout per level in overview videos

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

[0008](0008-one-layout-per-feature.md) computes one layout per feature, because moving elements destroy the mental map. An overview video ([0014](0014-overview-video-as-second-format.md)) zooms from a picture of all areas into single features, so it has more than one picture.

## Decision

- The overview has one fixed layout, and each feature has its own. Within a level nothing moves.
- During the zoom, the box of the area grows until it has the size of a frame in the feature picture, and the two pictures blend. Zooming out is the same in reverse.
- Elements of the area stand inside this frame, all others outside of it with the name of their area.

This extends 0008, which stays valid for each level.

## Alternatives

- One nested layout for all classes of all features, with a camera that only moves over it: most consistent in space, but needs a new kind of layout, and a class would have the same place in every feature even where it does not fit.

## Consequences

- The existing layout with dagre is reused; it only learned to keep a group of elements together.
- A class that appears in two features can have a different place in each.
