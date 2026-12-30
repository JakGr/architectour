# Open Questions

IDs O1 to O17 match the [concept](../Architecture-Tour-Design-Decisions.md), section 8. New questions continue the numbering. This file is the current list; answered questions move to the bottom with a link to the result.

## Needed for the video prototype

| ID | Question | Notes |
|---|---|---|
| O13 | Where does the export run, locally or in the cloud? | The prototype exports locally with Edge and ffmpeg (M2). Open for end users |
| O14 | Resolution, frame rate, font, colours, accessibility? | Contrast and subtitle size matter |

## Needed for the extraction spike

| ID | Question | Notes |
|---|---|---|
| O6 | Typical codebase size? | Affects the query strategy |
| O7 | Do LSP queries deliver enough, fast enough? | Spike: type/call hierarchy, latency, module dependencies; one language, two sample repos |

## Product

| ID | Question | Notes |
|---|---|---|
| O1 | Product, open-source project, or research/learning project? | |
| O2 | Target group: teams with AI-generated code or legacy codebases? | |
| O3 | Which viewpoints first? | Suggestion: context to components, change impact, decisions |

## Content

| ID | Question | Notes |
|---|---|---|
| O8 | Source of scenes? | Static call hierarchies/tests, runtime traces, or AI suggestion with verification |
| O9 | Source of the target state? | ADRs, ArchUnit rules, Structurizr |
| O10 | How do design decisions get into scenes? | ADRs, comments/commits, manual overlay, or LLM draft with approval. The prototype uses LLM drafts that quote a comment or Markdown file, plus approval (M6) |
| O18 | How do overlay references survive refactoring? | Follows from [ADR 0001](decisions/0001-derive-structure-from-code.md) |

## Later

| ID | Question | Notes |
|---|---|---|
| O15 | Voice narration, and which engine? | Deferred by [ADR 0006](decisions/0006-short-silent-feature-videos.md) |
| O16 | Project licence? | Matters if Remotion or similar is used |
| O21 | Can viewers click a box in the player to zoom into it? | M8 plans a video that runs by itself. Would fit US-4 |
| O17 | Visualise the component overview as a whiteboard? | |

## Answered

| ID | Question | Answer |
|---|---|---|
| O4 | Starting language? | TypeScript for the prototype, [ADR 0010](decisions/0010-typescript-compiler-api-first.md). Python is the second one; how it is analysed is decided in [ADR 0013](decisions/0013-python-with-tree-sitter-and-pyright.md) |
| O5 | Must extraction run without VS Code? | Yes for the prototype, [ADR 0010](decisions/0010-typescript-compiler-api-first.md) |
| O11 | Renderer technology? | Own SVG renderer, [ADR 0009](decisions/0009-own-svg-renderer.md) |
| O12 | Layout engine for the one-time feature layout? | dagre, [ADR 0011](decisions/0011-dagre-for-layout.md) |
| O19 | Which example feature does the prototype explain? | An invented one: [payment retry](../examples/payment-retry/README.md) |
| O20 | How long may a video about a whole codebase be? | At most 5 minutes, [ADR 0014](decisions/0014-overview-video-as-second-format.md) |
