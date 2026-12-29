# Devlog

Newest entry first.

## 2026-12-29: Renderer decision and example feature

**Done**
- Accepted ADR 0009: we build our own SVG renderer (answers O11).
- Invented the example feature "payment retry" with two design decisions (answers O19).
- Drafted the scene JSON: 5 scenes, 45 seconds.
- Initialised the Git repository.

**Next**
- Choose the runtime and export path (O13).
- Build the renderer as a page that plays the scene JSON in a browser, then add the MP4 export.

## 2026-12-29: Documentation structure

**Done**
- Split the concept's settled decisions (E1 to E13) into ADRs 0001 to 0008 and two product constraints.
- Recorded the own SVG renderer as a proposal (ADR 0009), since the concept only recommends it.
- Moved tracking of open questions to `open-questions.md`, grouped by what they block. Added O18 (stable overlay references) and O19 (example feature).
- Drafted five user stories from the concept.

**Noticed**
- The dependency-cruiser link in the concept's sources points to `danielo515/dependency-cruiser`, which looks like a fork rather than the main repository. To be checked.
- The current dev machine (Windows) has Git and Edge, but Node.js, Python and ffmpeg were not found on the PATH. The video prototype needs at least a runtime and ffmpeg (O13).

**Next**
- Settle O11 (renderer) and O19 (example feature), then draft the scene JSON schema and build the video prototype.
