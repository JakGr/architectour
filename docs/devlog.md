# Devlog

Newest entry first.

## 2026-12-30: M8, overview of the whole codebase

**Done**
- The user tested and approved the Python support, and chose M8 as the next step.
- Accepted ADR 0015: one layout per level.
- New format in `overviews/`: areas, their relations, an intro and features. Wrote one by hand for the payment retry example, a video of 105 seconds with three features.
- The checker compares areas and their relations with the code, limits the video to 5 minutes and lists files without an area.
- `npm run overview` lets Claude draft in two stages: areas and features from the structure, then each feature from its files.
- `check`, `approve`, `export` and the player accept both formats.

**Learned**
- The feature videos did not change: every frame of the seven existing scenes is identical to before, also with reduced motion.
- An arrow ran through the label of the frame. The label now looks for a free corner.
- Of 182 random graphs with a frame, 178 found a layout. The other four, with 6 or 7 elements, were refused with a message.
- The export of 105 seconds took 49 seconds.

**Not verified yet**
- No real draft by Claude. The tests use prepared answers.
- The approval of an overview in a terminal, and overviews in the interactive player.
- Video length and memory use near the limit of 5 minutes.

**Next**
- Run `npm run overview` on p-queue and on a larger codebase we did not write.

## 2026-12-30: Plan for an overview of the whole codebase

**Done**
- Added milestone M8 to the implementation plan: `npm run overview` explains a whole codebase and zooms from the overview into features. The feature videos stay as they are.
- Accepted ADR 0014: a second video format of at most 5 minutes.

**Next**
- M8 comes after the test with a Python project we did not write and after showing the videos to developers.

## 2026-12-30: Python

**Done**
- The user ran `npm run approve`, the first real approval: the p-queue scene about failed uploads is now final.
- Added a Python extractor (tree-sitter for the syntax, Pyright for the names). `pyproject.toml` or `tsconfig.json` decides the language. ADR 0013 is accepted.
- Quotes behind decisions can also come from Python comments and docstrings.
- Wrote the payment retry example in Python and exported its video. After renaming a class, the export stops with a clear message.
- New dev dependencies: `pyright`, `web-tree-sitter`, `tree-sitter-python`.

**Learned**
- Pyright resolves attributes, inheritance and re-exported names without an installed Python. The small test project takes less than a second.
- By default Pyright runs the `python` it finds. We give it a path that does not exist. Checked by logging all program starts, also with a project that contains its own `python.exe` and Pyright settings: nothing from the project was started.
- Hidden folders are now skipped when Markdown files are collected for a draft, in both languages.

**Not verified yet**
- The Python example has never been run, because Python is not installed here. Pyright finds no type errors in it.
- No real draft by Claude for Python code yet; the test uses a prepared answer.
- Speed and results with larger projects, or with code without type hints.

**Next**
- Test a Python project we did not write.

## 2026-12-29: Security considerations

**Done**
- Went through the risks of using the tool on one's own machine and added two of them to the implementation plan: code sent to Anthropic, and instructions hidden in analysed code.
- `npm audit` reports no known vulnerabilities.

**Learned**
- The player's server is no notable risk: it only runs on demand and listens only on 127.0.0.1.
- This was no full security review. One is needed before others use the tool or it runs on a server.

## 2026-12-29: Player server listens only locally

**Done**
- Started the Vite server briefly and checked it: its only listener is 127.0.0.1:5173. The player answers there, and the server is not reachable through the network address of the machine.

## 2026-12-29: Usage guide

**Done**
- Rewrote the README as a guide: setup, a video about your own code in four steps, all commands, and what the check covers.

**Not verified yet**
- `npm run approve`: only the refusals (no terminal, not a draft file) have been tested, not the question and the approval itself.

**Next**
- Approve or reject the draft about the rate limit of p-queue.
- Try the tool on a project of our own, and have people watch the videos.

## 2026-12-29: Several scenes per folder

**Done**
- Scenes moved to `scenes/<name>.json`, one file per topic. Check and export take a folder or a single file.
- Drafts get a name from their title and never overwrite anything. Videos go to `out/<example>/<name>.mp4`.
- The player has a list of all scenes, including local drafts. Tested in Edge with the built files and without a web server.

**Next**
- Have people watch the videos.
- Try more repos and topics with `npm run draft`.

## 2026-12-29: M6, scene drafts by Claude

**Done**
- Accepted ADR 0012: drafts come from the Claude Code CLI.
- `npm run draft` sends the model and the code to Claude, checks the answer and returns problems up to two times. Then it exports a video marked as draft.
- Every decision in a draft must quote a comment or Markdown file. The checker looks for the quote, so rationale cannot be invented without notice.
- `npm run approve` shows all texts to a person and only then replaces `scene.json`. It refuses to run without a terminal.
- First real run: a scene about the rate limit of p-queue passed at the first attempt, in about one minute including the video.

**Learned**
- One run says little about reliability. The repair loop has only been tested with prepared answers.
- The checks cannot tell whether a sentence is true or whether a decision sums up its quote correctly. That remains the task of the person who approves.
- A folder holds one scene, so approving a second topic replaces the first.

**Next**
- Have people review drafts and watch the videos.
- Try more repos and topics, and count how often the check rejects a draft.

## 2026-12-29: p-queue, a repo we did not write (M5, second part)

**Done**
- Wrote a 54 second scene about p-queue 10.0.0: how a task gets into the queue and which one runs next.
- Extended the extractor: object types (`type X = { ... }`) are now nodes, and so are members with a function type.
- Fixed the layout: text boxes now keep clear of the whole label of an arrow, not only of its centre.

**Learned**
- The goal "no changes to renderer or extractor" was met for the renderer only. PQueue calls its queue through an object type, which the extractor did not know. Without the change, two relations of the scene could not be checked.
- Calls of function values stay invisible: that PQueue runs the task of the caller is not in the model. The scene can show it only because "Your code" is external, so that relation is unchecked.
- Rationale can come from code comments. Both decisions in the scene do, so they need no guessing (relevant for O10).
- The layout can put the starting point at the bottom, as here. A reading direction is not part of the scene format.

**Next**
- Show both videos to people who do not know the code.
- M6: scene drafts by an LLM. Needs a decision on the provider and how to call it.

## 2026-12-29: Automatic layout (M5, first part)

**Done**
- Accepted ADR 0011: dagre places elements and arrows (answers O12). The hand-made `layout.json` is gone.
- Text boxes are placed by a search for free space close to their element, away from other elements, arrows and labels.
- Arrows can bend now, so they lead around elements.
- Tested with the payment retry scene and five made-up graphs of one to eight elements.

**Learned**
- Computing the layout for the payment retry scene takes less than 0.1 seconds.

**Next**
- Second part of M5: a video for a small repo we did not write. Proposal: p-queue.

## 2026-12-29: M4, checker

**Done**
- Elements and relations of the scene now refer to the code. `npm run check` compares them with a freshly extracted model, and also checks reading times and the length of 30 to 60 seconds.
- The export runs the same check first and stops on any problem. Renaming `RetryWorker` in a copy of the sample made it fail and name the new class.
- M1 to M4 are done, so the first prototype is complete.

**Learned**
- A claim that fails the check stops the export. ADR 0003 left this open; for the prototype this follows the plan.
- The checker confirms that a relation exists, not that its label or the text about it is true. Texts and rationale still need a person (ADR 0003, O10).
- References are names, so every rename breaks them. That is the wanted alarm, but O18 stays open.

**Next**
- Show the video to people who do not know the feature: do they understand it, and is the reading time right?
- M5: a small repo we did not write, and automatic layout (O12).

## 2026-12-29: M3, sample code and extractor

**Done**
- Accepted ADR 0010: TypeScript and the compiler API for the prototype (answers O4 and O5).
- Wrote the payment retry feature as a small TypeScript project with tests. Key and queue survive a restart, as the scene claims.
- Built the extractor (`npm run extract`). It finds files, classes, interfaces, functions and methods, and the relations imports, calls, creates, extends and implements, each with its line.
- All six components of the scene are in the model at the right line, and there is a call behind every relation.

**Learned**
- TypeScript 7 has a new API that talks to a local compiler process through a pipe. No extra package is needed.
- The expected mismatch is real: the scene shows queue to worker, the code calls from worker to queue.
- Known gap: calls of function values, such as callbacks, have no fixed target and are missing from the model.

**Next**
- M4: references from the scene to the model, and the checker.

## 2026-12-29: M2, MP4 export

**Done**
- `npm run export` turns the payment retry scene into a 45 second MP4 (1920x1080, 30 fps, about 1.1 MB). It uses the installed Edge and ffmpeg, and no web server.
- Compared six decoded video frames with fresh renderings: SSIM is at least 0.996.
- Checked that a missing ffmpeg and a broken scene stop the export with a clear message and leave no video behind.

**Learned**
- Only 356 of the 1350 frames differ, so identical frames are rendered once. The export took about 24 seconds.
- Node.js runs our TypeScript directly if imports have file extensions, so the export needs no build step.
- ffmpeg was already installed, only missing from the PATH of the tool session.

**Next**
- Show the video to a few people before investing in M5 and M6 (see the risks in the plan).
- M3: sample repo and extractor.

## 2026-12-29: Failed calls

**Done**
- Added the `fail` action to the scene format and renderer. The provider timeout in the payment retry scene now ends in a dashed red arrow with a cross.

**Learned**
- A timeout is not a call that never arrived: the provider may still charge, which is the reason for the idempotency key. The dot therefore reaches the provider before the mark appears.

**Next**
- M2: MP4 export. Needs ffmpeg and `playwright-core`.

## 2026-12-29: M1, renderer and browser player

**Done**
- Built the SVG renderer (`src/renderer`), the player (`index.html`, `src/player`) and a hand-made `layout.json` for the payment retry scene.
- Added tests for determinism, timeline rules, line breaking, text box placement and reference errors.
- Checked the player in headless Edge: the scene plays from start to end; pause, seeking, replay and reduced motion work.

**Learned**
- Node.js was installed after all, only missing from the PATH of the tool session. This corrects the note in the entry "Documentation structure".
- Line breaking needs font widths outside the browser. `scripts/generate-font-metrics.mjs` reads them from the shipped Inter font; they match Edge for all ASCII characters.
- Starting the test server triggered a Windows firewall prompt. The Vite config now sets the host to 127.0.0.1; the actual listening address has not been verified yet.
- The scene format cannot show a failure: the provider timeout looks like a successful call.

**Next**
- Decide whether the format needs a "failed" flow.
- M2: MP4 export. Needs ffmpeg and `playwright-core`.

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
