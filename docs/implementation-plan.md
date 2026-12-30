# Implementation Plan

**Status:** M1 to M6 are built, 2026-12-29. Python was added on 2026-12-30. Confirmed technical choices are recorded in the [ADRs](decisions/README.md); the others below are recommendations that the prototype follows.

## Next steps

**Status:** updated 2026-12-30. The order is a recommendation, except that the user decided to add Python before showing the videos to developers.

1. **Done: finish the open check.** The user ran `npm run approve` and approved a p-queue draft, the scene about failed uploads.
1. **Done: analyse Python**, see M7.
1. **Test a Python project we did not write.** Our own example may fit the extractor too well.
1. **Show the videos to 3 to 5 developers who do not know the code.** Can they explain the feature afterwards? Is the reading time right? This answers the first question of the prototype, which no test can.
1. **Try our own code and more repos.** Count how often the check rejects a draft and how often a person finds a wrong sentence.
1. **Fix what these tests show.** Known candidates: the reading direction of the layout, calls of function values, and references that break when code is renamed (O18).
1. **Decide the direction.** Product, open source or research (O1), target group (O2), and only then the VS Code extension or further languages.

## Goal of the first prototype

One MP4 of 30 to 60 seconds that explains one feature of a **small, real code repo**. Every component and relation shown is checked against that code.

The prototype should answer two questions:

1. Does such a video help someone understand the feature?
2. Can the shown structure be checked against the code automatically?

## Pipeline

```
code repo --> extractor --> model.json --+
                                         +--> checker --> layout --> renderer(t) --> player (browser)
scene (drafted by Claude or handwritten) +                                      \-> frames --> MP4
```

## Milestones

### M1: Renderer and browser player

**Status:** done, 2026-12-29.

- `render(scene, layout, t)` returns an SVG string and has no side effects.
- Effects: `show`, `dim`, `highlight`, `flow`, `text`, `decision`.
- Page with play, pause and a timeline. Reduced motion is respected.
- Positions are set by hand in `layout.json`.

**Done when** the payment retry scene plays from start to end, and the same `t` always gives the same SVG (tested).

### M2: MP4 export

**Status:** done, 2026-12-29. Frames are piped to ffmpeg instead of saved as PNG files.

- A script renders each frame in the installed Edge, saves PNGs and calls ffmpeg.
- Start with 1920x1080 at 30 fps, about 1350 frames for 45 seconds.

**Done when** one command produces an MP4 that matches the player.

### M3: Sample repo and extractor

**Status:** done, 2026-12-29.

- Write the payment retry feature as a small, runnable TypeScript project (about 6 files) with tests. This turns the invented example into real code.
- The extractor reads it with the TypeScript compiler API and writes `model.json`: files, classes, functions, imports and calls, with file and line.
- The extractor sits behind one interface, so LSP or SCIP can replace it later.

**Done when** all components of the scene appear in `model.json` with correct code locations.

### M4: Checker

**Status:** done, 2026-12-29.

- Scene elements and relations get a `ref` to the model.
- The checker reports missing references, texts that are too short on screen, and videos outside 30 to 60 seconds. Export stops on errors.
- Things without code, such as an external provider, must be marked as external.

**Done when** renaming a class in the sample repo makes the export fail with a clear message.

**M1 to M4 are the first prototype.**

### M5: Second repo and automatic layout

**Status:** done, 2026-12-29, with one exception: p-queue needed no change to the renderer, but one to the extractor (object types).

- Compute the layout with ELK or dagre instead of by hand (O12).
- Make a video for a small repo we did not write.

**Done when** the second video needs no changes to renderer or extractor code.

### M6: Scene drafts by an LLM

**Status:** built, 2026-12-29. A draft became a video without manual steps; no draft has been approved by a person yet.

- The LLM drafts `scene.json` from `model.json` and existing ADRs or docs. The checker validates it, a person approves the rationale.

**Done when** an approved draft becomes a video without writing the scene by hand.

### M7: Python

**Status:** done, 2026-12-30, with our own example only.

- A second extractor reads Python with tree-sitter and Pyright ([ADR 0013](decisions/0013-python-with-tree-sitter-and-pyright.md)).
- Check, draft, approval and export work with both languages. Renderer, layout and player did not change.

**Done when** the payment retry example in Python becomes a video, and renaming a class stops the export with a clear message.

## Not in the prototype

VS Code extension, MCP, CI, voice, quizzes, change/diff views, languages other than TypeScript and Python.

## Technical choices

| Topic | Recommendation | Reason |
|---|---|---|
| Language of the tool | TypeScript on Node.js | One language for player, export and the later VS Code extension |
| First analysed language (O4) | TypeScript | The compiler API gives resolved types without a separate language server |
| Second analysed language | Python, with tree-sitter and Pyright | Resolves names without an installed Python |
| Extraction (O5) | Compiler API instead of VS Code LSP commands | The prototype runs without VS Code. Differs from the concept's recommendation, for the prototype only |
| Frames to PNG | Edge, controlled by `playwright-core` | Same rendering as the player, no extra browser download |
| MP4 (O13) | Local ffmpeg | Simple and robust; WebCodecs stays an option for end users |
| Tests | Vitest | Little setup for TypeScript |

Setup needed: Node.js for M1, ffmpeg for M2.

## Risks

- **Drafting sends code to Anthropic.** `npm run draft` must not be used on confidential code without permission, or on files that contain passwords or keys. All other commands process the code locally.
- **Analysed code can contain instructions for the LLM.** Claude runs without tools, so they cannot trigger actions, but they could distort the texts of a draft. The approval by a person is the safeguard.
- **Flow direction differs from code direction.** The scene shows the queue delivering to the worker, but in code the worker may call the queue. The checker must accept a relation backed by a reversed code edge, and the scene must say so explicitly.
- **SVG does not wrap text.** The renderer needs its own line breaking with known font widths, so we ship one fixed font.
- **Our own sample repo is too friendly.** We write code and scene to fit each other. Only M5 shows whether the approach generalises.
- **A correct structure can still be a poor explanation.** Show the M2 video to a few people before investing in M5 and M6.
