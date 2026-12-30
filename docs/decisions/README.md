# Architecture Decision Records

One file per decision, named `NNNN-short-title.md`. Copy [template.md](template.md) to start a new one.

Statuses: `Proposed`, `Accepted`, `Rejected`, `Superseded by NNNN`. Accepted ADRs are not rewritten; a changed decision gets a new ADR.

| ADR | Decision | Status | Concept ref |
|---|---|---|---|
| [0001](0001-derive-structure-from-code.md) | Derive structure from code, keep human knowledge in an overlay | Accepted | E3, E5 |
| [0002](0002-own-json-system-model.md) | Use our own JSON system model | Accepted | E3, E4 |
| [0003](0003-llm-only-explains.md) | The LLM only explains; facts are extracted deterministically | Accepted | E6 |
| [0004](0004-decouple-player-and-extractor.md) | Decouple player and extractor through JSON formats | Accepted | E7 |
| [0005](0005-vs-code-first.md) | VS Code is the first IDE | Accepted | E1 |
| [0006](0006-short-silent-feature-videos.md) | Short, silent MP4 videos about one sub-feature | Accepted | E9, E10, E11 |
| [0007](0007-renderer-as-function-of-time.md) | The renderer is a function of time | Accepted | E12 |
| [0008](0008-one-layout-per-feature.md) | Compute the layout once per feature | Accepted | E13 |
| [0009](0009-own-svg-renderer.md) | Build our own SVG renderer | Accepted | O11 |
| [0010](0010-typescript-compiler-api-first.md) | Analyse TypeScript first, with the compiler API (prototype) | Accepted | O4, O5 |
| [0011](0011-dagre-for-layout.md) | Compute the layout with dagre | Accepted | O12 |
| [0012](0012-draft-scenes-with-claude-code.md) | Draft scenes with the Claude Code CLI | Accepted | |
| [0013](0013-python-with-tree-sitter-and-pyright.md) | Analyse Python with tree-sitter and Pyright (prototype) | Accepted | O4, O5 |
| [0014](0014-overview-video-as-second-format.md) | A longer overview video as a second format | Accepted | O20 |
| [0015](0015-one-layout-per-level.md) | One layout per level in overview videos | Accepted | E13 |

Two settled points are product constraints rather than architecture decisions:

- **Gamification is not the focus** (E2). It may become an optional layer later.
- **Reduced motion is respected** (E8). This applies to every interactive player.
