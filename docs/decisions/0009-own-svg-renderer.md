# 0009: Build our own SVG renderer

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

We need animated arrows, highlights and text boxes with pointers, for both the live player and the MP4 export (see [0007](0007-renderer-as-function-of-time.md)). This answers O11.

## Decision

Build our own SVG renderer driven by the scene JSON. Export goes from SVG frames to PNG to MP4 via ffmpeg.

## Alternatives

- **D2:** good for a throwaway prototype, but closer to slide changes than choreography.
- **Motion Canvas:** good control in TypeScript, but its editor is standalone rather than embedded in VS Code.
- **Remotion:** produces real MP4s, but larger companies need a paid licence.
- **Manim:** strong for maths, awkward for architecture diagrams.
- **Mermaid:** named as an option, not evaluated in depth.

## Consequences

- One scene model, one renderer, no third-party renderer licence.
- More custom work, especially for text layout and pointers.
- The export environment must be clarified (O13).
