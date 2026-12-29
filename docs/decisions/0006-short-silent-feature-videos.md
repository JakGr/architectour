# 0006: Short, silent MP4 videos about one sub-feature

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

A video of a whole system would be either too long or too shallow.

## Decision

- Output is MP4, 30 to 60 seconds long.
- Each video covers one sub-feature including its design decisions.
- There is no voice narration at first. Timing follows the reading time of the text boxes.

## Alternatives

- Whole-system videos: not at first.
- Voice narration: deferred. Timing and scenes are separate, so audio can be added later (O15).

## Consequences

- Reading time and the 60-second limit compete, so the text budget per video is tight. The scene format needs a duration check.
- Text boxes double as subtitles and must be legible (O14).
