# 0007: The renderer is a function of time

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The live player and the video export should show the same thing. Real-time capture is unreliable for heavy scenes.

## Decision

The renderer is a deterministic function of time `t`. The live player and the video export use the same code.

## Alternatives

- Real-time capture (MediaRecorder): rejected as unreliable for heavy scenes.

## Consequences

- Seeking, pausing and frame-by-frame export need no extra logic.
- Rendering must not depend on wall-clock time, unseeded randomness, or state from earlier frames. CSS transitions and similar browser-driven animations are therefore ruled out.
- Individual frames can be snapshot-tested.
