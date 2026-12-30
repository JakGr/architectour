# 0014: A longer overview video as a second format

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

The tool should also explain a whole codebase. [0006](0006-short-silent-feature-videos.md) ruled out whole-system videos "at first", because they would be too long or too shallow.

## Decision

- A separate command, `npm run overview`, makes a video about the whole codebase. It starts with a high-level overview and zooms into its boxes to explain the most important features.
- This video takes at most 5 minutes.
- If a feature uses several areas, the camera zooms into the area where the feature starts. Elements of other areas appear at the edge of the picture, marked with the name of their area.
- 0006 stays valid for videos about one sub-feature. They do not change.

## Alternatives

- Replace the feature videos: rejected, they stay useful on their own.
- Several short videos instead of one: would lose the zoom, which shows where a feature belongs.

## Consequences

- The checker needs separate time limits for the two formats.
- The zoom needs a layout per level. How this fits [0008](0008-one-layout-per-feature.md) is still to be decided.
