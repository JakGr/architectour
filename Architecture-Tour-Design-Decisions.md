# Project: Animated Architecture Explanations for Existing Codebases

Status: 2026-12-29. Working document for continuing the work (e.g. in Claude Code). It separates **settled decisions**, **assumptions/hypotheses** and **open questions**.

> Decisions (section 2) and open questions (section 8) are now maintained in [docs/decisions](docs/decisions/README.md) and [docs/open-questions.md](docs/open-questions.md). Where they differ from this document, those files apply.

---

## 1. Goal and Positioning

**Goal:** Understand existing codebases (AI-generated or human-written) and keep working on them. Diagrams and architecture knowledge are turned into short, animated explanations.

**Non-goals (for now):**
- Gamification is not a must-have. It stays an optional later layer.
- Not a pure PR-review tool. The focus is on understanding and further development.
- No manually maintained diagrams. Structure is always derived from the code.

**Positioning (hypothesis, not validated):** Not yet another "codebase visualizer", but a tool that helps people understand (also AI-generated) codebases through visible viewpoints, scenes and animated guided exploration. Structural claims are checked against extracted facts, and intent/rationale (ADRs) sits on top as an overlay.

**Background (from research):** "Comprehension debt": AI code is produced faster than people can understand it. An RCT with 52 engineers: the AI group scored 17% lower on a comprehension quiz. Developers spend about 58% of their time on program comprehension. (Study sources were not re-verified in detail.)

---

## 2. Settled Decisions

| # | Decision | Status |
|---|---|---|
| E1 | First IDE: **VS Code**. Other IDEs (JetBrains, Visual Studio) later. | settled |
| E2 | Gamification is not the focus. | settled |
| E3 | Inspiration from **MBSE**: one model, many views (ISO/IEC/IEEE 42010 viewpoints), traceability, drift detection. | settled (as inspiration) |
| E4 | **Own system model first (JSON)**. SysML v2 at most later as an export. | settled (recommendation accepted, question 1) |
| E5 | **Structure is always derived from code.** Human knowledge (intent, rationale, scenes) lives in a **separate overlay** that references code elements. | settled |
| E6 | **The LLM only explains.** Every structural claim is checked against deterministically extracted facts. | settled |
| E7 | **Player and extractor are decoupled** via JSON formats. | settled |
| E8 | Reduced motion is respected. | settled |
| E9 | **Video output: MP4**, length **30 s to 1 min**. | settled |
| E10 | Videos initially cover **one sub-feature including its design decisions**, not the whole system. | settled |
| E11 | **No voice narration** at first. Timing is based on reading time of the text boxes. Audio can be added later because timing and scenes are separate. | settled |
| E12 | The renderer is a **function of time `t`** (deterministic). Same code for the live player and the video export. | settled (design principle) |
| E13 | **Compute the layout once per feature**; scenes only fade in/out/highlight (preserves the mental map, no re-layout per scene). | settled (design principle) |

---

## 3. Architecture: Seven Components

1. **Extraction** (code → system model JSON)
2. **Rules/ADRs** (target state, decisions)
3. **Change model** (what is new/removed/violated?)
4. **Tour generator** (scenes from model + overlay; LLM only for text, checked)
5. **Renderer/layout** (scene to frame)
6. **Player** (interactive; optional gamification)
7. **Hosts** (VS Code, MCP, CI/PR, standalone HTML, **MP4 export**)

### Interchange Formats
- **Structure model:** JSON (nodes and edges with code location).
- **Findings/rule violations:** SARIF.
- **ADRs:** Markdown with front matter.
- **Tour/scenes:** JSON (modelled on CodeTour).
- **Host communication (webview):** postMessage protocol.
- **Results (quiz etc.):** results JSON.

Sketch (illustrative only, not implemented):

```json
// Structure model
{ "nodes": [{ "id": "OrderService", "kind": "class", "pkg": "app.order",
              "loc": { "file": "src/OrderService.java", "line": 12 } }],
  "edges": [{ "from": "OrderService", "to": "PaymentGateway", "kind": "uses" }] }

// Tour
{ "steps": [{ "focus": ["OrderService", "PaymentGateway"], "change": "added",
              "finding": "layer-violation-3", "adr": "ADR-007",
              "text": "…", "question": { "type": "choice", "options": ["…"] } }] }
```

---

## 4. Extraction from Code (Options and Recommendation)

| Approach | Accuracy | Languages | Usable without IDE |
|---|---|---|---|
| 1 VS Code commands (LSP) | high (semantic) | many, depending on server | no |
| 2 Own LSP client | high | many | yes |
| 3 SCIP indexers | high | about 10 | yes |
| 4 Tree-sitter (WASM) | medium (syntax only) | very many | yes |
| 5 Ready-made VS Code generators (juml, J2UML, Swark …) | varies | single languages | partly; not viable as a foundation |
| 6 Ecosystem tools (dependency-cruiser, ArchUnit, godep-cruiser) | high | one per tool | yes |
| 7 Joern / Code Property Graph | high, heavy | about 10 | yes (JDK 21) |

The columns are an assessment based on the research.

**Verified VS Code built-in commands:** `vscode.executeDocumentSymbolProvider`, `executeWorkspaceSymbolProvider`, `executeDefinitionProvider`, `executeTypeDefinitionProvider`, `executeImplementationProvider`, `executeReferenceProvider`, `vscode.prepareCallHierarchy` / `provideIncomingCalls` / `provideOutgoingCalls`, `vscode.prepareTypeHierarchy` / `provideSupertypes` / `provideSubtypes`.

**Limitations:** Not every server supports everything. Queries are position-based (no whole-project graph). Results depend on build/configuration (clangd needs `compile_commands.json`, jdtls needs Maven/Gradle). Tree-sitter does not resolve names. GitHub Stack Graphs was archived on 2025-09-09.

**Recommendation (hypothesis, to be confirmed by a spike):**
1. Start in VS Code with LSP commands for **one** language. Query neighbourhoods only when a scene needs them.
2. Possible combination: Tree-sitter for a fast skeleton, LSP for type/call relationships.
3. Later adapters: dependency-cruiser JSON, SCIP (for CI/MCP).
4. LLM only as a checked add-on (naming, grouping, explanation).
5. Extractor behind **one** interface that outputs the system model JSON.

---

## 5. Host in VS Code

- A webview is an iframe-like panel; scripts inside have no access to the VS Code API. Communication via `postMessage` / `onDidReceiveMessage`. Local resources via `asWebviewUri` and `localResourceRoots`. A Content Security Policy is required (no inline scripts, bundle the player code). The docs recommend using webviews sparingly.
- Hybrid recommendation: native Tree View / Comments for steps and findings, **one** webview for the animated player, **one** tour JSON as the single source.
- Alternatives (not examined in depth): Comments API, CodeTour-style `.tour` files, Walkthroughs, Markdown preview scripts (Mermaid), notebook renderer, MCP Apps, Simple Browser. Chat Participants are deprecated.

---

## 6. Video Pipeline (Current Focus)

### Requirements
MP4, 30 to 60 s, one sub-feature with design decisions, no narrator, with text boxes and animated arrows/relationships.

### Building Blocks
1. Scene JSON (elements, actions, texts, durations). An extension of the tour JSON.
2. Fixed layout computed once for the feature's elements.
3. Effect vocabulary: fade in, grey out, animate arrow (stroke animation), highlight, text box with pointer, dashed/struck-through for alternatives, colour change for new/removed/violation, camera zoom.
4. Renderer: frame `t` as SVG.
5. Export: SVG frames, PNG, ffmpeg, MP4. (Later alternative: WebCodecs in the browser.)
6. Reading-time-based minimum duration per text box; text boxes double as subtitles.

### Scene Outline (about 45 s)

| Scene | Sec. | Content | Animation |
|---|---|---|---|
| 1 Context | 6 | Feature and involved components, rest greyed out | Nodes fade in |
| 2 Flow | 12 | How the feature works | Arrows run along the flow |
| 3 Decision A | 9 | Choice, alternative, reason | Text box with arrow, alternative dashed |
| 4 Decision B | 9 | Second decision | as above |
| 5 Consequences | 9 | What to keep in mind when continuing work | Affected places highlighted |

Each decision follows the same pattern: **Choice / Alternative / Reason**. Later this is the link to ADRs.

### Evaluated Off-the-Shelf Options

| Option | Fit | Notes |
|---|---|---|
| **D2** | Throwaway prototype | Animated connections, export to WebM/GIF via ffmpeg (>= 5.1, libvpx-vp9). Multiple boards can be bundled into one SVG with interval transitions (`--animate-interval`). More slide change than choreography; text boxes with pointers would have to be built ourselves. Animated transitions were still marked alpha in the research. |
| **Motion Canvas** | Control in TypeScript | Generator-based, editor with live preview, but a standalone editor rather than embedded in VS Code. |
| **Remotion** | React, many variants | Real MP4s. Free for individuals and companies up to 3 people, otherwise a company licence. For automation: $0.01 per render, $100/month minimum. **Check the licence before a product decision.** |
| **Manim** | Python, LLM pipelines | MIT licence. Strong for maths, awkward for architecture diagrams. Research exists on planner/coder LLM pipelines. |
| **Own SVG player** | **Recommendation** | Same player for the live tour and the video, only our scene model as the source, no licensing questions. More custom work. |

### Rendering Notes
- Real-time capture (MediaRecorder) is unreliable for heavy scenes; deterministic frame-by-frame rendering is more robust.
- With WebCodecs, the encoder queue must be awaited, otherwise memory can overflow.
- Dynamic graphs: stable positions matter more than a pretty re-layout (mental map; incremental layout).
- Note from a practical report: rigid storyboard templates made all videos look the same. Hence a small vocabulary with free composition instead of a fixed schema.

---

## 7. Market and Risks (Summary)

**Partial overlaps exist, but no product was found** that combines animated, architecture-focused, ADR-linked guided exploration with verified understanding.

Related projects: CodeSee (shut down Feb 2024, handed to GitKraken; **reasons for the shutdown unconfirmed**, post-mortems found looked machine-generated), Softagram, ArchLens, Understand Anything (MIT, closest relative), CodeRabbit/Greptile (sequence diagrams in PRs), Graphite/Cursor Code Tours, DeepWiki variants, Sourcetrail (discontinued 2021), Sourcegraph, CodeMap (ICPC 2026), LACY (FSE 2026).

**Risks:**
- Demand unproven (CodeSee).
- Fast-moving competitors (Understand Anything, Graphite, Cursor, CodeRabbit/Greptile).
- LLM + SysML v2 / LLM architecture views are error-prone (best model 62% SysM-F1 in one study), so validation is mandatory.

---

## 8. Open Questions

**Product**
- O1: Product, open-source project, or research/learning project?
- O2: Target group: teams with AI-generated code or legacy codebases?
- O3: Which viewpoints first? (Suggestion: entry point context to components, change impact, decisions)

**Extraction**
- O4: Starting language (Java, TypeScript, Python, C# …)?
- O5: Must extraction also run without VS Code (CI, agent via MCP)? If so, an own LSP client or SCIP is needed earlier.
- O6: Typical codebase size (thousands vs. millions of lines)? Affects the query strategy.
- O7: Spike pending: (a) do type/call hierarchy really work with the chosen server, (b) query latency, (c) can module/package dependencies be derived. Suggestion: one language, two sample repos (small, mid-size).

**Scenes and Content**
- O8: Source of scenes: static call hierarchies/tests, runtime traces, or AI suggestion with verification?
- O9: Source of the target state: ADRs, ArchUnit rules, Structurizr?
- O10: How do a feature's design decisions get into the scenes: from ADRs, from code comments/commits, by hand in the overlay, or as an LLM draft with approval?

**Rendering**
- O11: Renderer technology: own SVG/Canvas (recommended), Mermaid, D2 WASM?
- O12: Layout engine for the one-time feature layout (e.g. ELK, dagre, D2 engines)? Not compared yet.
- O13: Export environment: does ffmpeg run locally for the user or in a cloud environment? Check beforehand whether ffmpeg and a browser for SVG rendering are available there.
- O14: Resolution, frame rate, font, colour scheme, accessibility of the videos (contrast, subtitle size).
- O15: Voice narration later: yes/no, which engine (offline vs. cloud)?

**Organisation**
- O16: Project licence, in case Remotion or similar is used.
- O17: Should the component overview be visualised as a whiteboard? (Offered earlier, not taken up.)

---

## 9. Suggested Next Steps

1. **Video prototype without VS Code:**
   - One scene JSON for an example feature with two design decisions (a real feature from the user, otherwise an invented example).
   - Renderer produces SVG frames, ffmpeg produces the MP4.
   - Optionally beforehand: a D2 prototype for comparison.
2. **Extraction spike** (see O7).
3. **Draft the schemas:** system model JSON and scene JSON with the fields Choice/Alternative/Reason.
4. **Webview player** in VS Code using the same renderer.
5. Then adapters (dependency-cruiser, SCIP) and MCP integration.

---

## 10. Sources (Selection)

- VS Code Built-in Commands: https://code.visualstudio.com/api/references/commands
- SCIP: https://github.com/scip-code/scip
- @vscode/tree-sitter-wasm: https://www.npmjs.com/package/@vscode/tree-sitter-wasm
- dependency-cruiser: https://github.com/danielo515/dependency-cruiser
- Joern: https://docs.joern.io/
- mcpls: https://github.com/bug-ops/mcpls
- D2 exports: https://www.d2lang.com/tour/exports
- Remotion terms: https://www.remotion.dev/docs/terms
- Motion Canvas: https://github.com/motion-canvas/motion-canvas
- Manim Community: https://github.com/ManimCommunity/manim
- canvas-record (WebCodecs capture): https://npmjs.com/package/canvas-record
- WebCodecs docs (MDN): https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Using_the_WebCodecs_API
- yFiles Incremental Layout (mental map): https://docs.yworks.com/yfiles-html/dguide/layout-incremental_layout/
- Manimator (LLM pipeline): https://arxiv.org/html/2507.14306v1
