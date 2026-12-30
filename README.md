# ArchitekTour Agent

Turns the architecture of an existing codebase into short, animated explanations, so people can understand and keep working on code they did not write (AI-generated or human-written).

**Status:** prototype. It makes silent videos of 30 to 60 seconds about one feature of a small TypeScript or Python project, or of up to 5 minutes about the whole project, and checks the shown structure against the code.

## Setup

| Needed | For |
|---|---|
| Node.js (tested with 26) | everything |
| Microsoft Edge | video export |
| ffmpeg on the PATH | video export |
| [Claude Code](https://claude.com/claude-code) with a login | only `npm run draft` and `npm run overview` |

```
npm install
```

Try it with an included example:

```
npm run export -- examples/p-queue
```

This writes `out/p-queue/priorities.mp4`. It takes about 20 seconds and needs no web server.

## Make a video about your own code

### 1. Add the code

Create a folder in `examples/` and copy a small TypeScript or Python project into its `code` folder:

```
examples/my-project/
  code/
    tsconfig.json    for TypeScript, must include the source files
    pyproject.toml   for Python, may be empty
    src/...
  scenes/            created by the next step
```

- Exactly one of the two project files is required. It decides the language.
- The code is only read, never run. Its dependencies do not have to be installed, and neither does Python.
- For Python, all `.py` files in `code` are read, except in hidden folders and virtual environments. Leave out tests if the video should not cover them. Type hints help: without them, many calls cannot be assigned.
- If `tsconfig.json` extends a package that is not installed, replace it with a simple one, as in [examples/p-queue/code/tsconfig.json](examples/p-queue/code/tsconfig.json).
- If you cloned the project, copy it without its hidden `.git` folder.

### 2. Let Claude draft a scene

**This sends the source files, and the Markdown files next to them, to Anthropic.** It counts towards your Claude usage limits.

```
npm run draft -- examples/my-project "How a failed upload is repeated"
```

Without a topic, Claude chooses one. The code can have up to 400,000 characters.

The draft is checked automatically. If there are problems, Claude gets them back and tries again, up to three attempts in total. The result is a scene in `scenes/<title>.draft.json` and a video in `out/my-project/`, marked as a draft.

### 3. Watch and approve it

The checks cannot tell whether a sentence is true. Watch the video, then run this in a terminal:

```
npm run approve -- examples/my-project/scenes/<title>.draft.json
```

It shows all texts and the quoted source of each design decision. If you answer `y`, the draft becomes `scenes/<title>.json`. To correct something first, edit the draft file; approving checks it again.

### 4. Export the final video

```
npm run export -- examples/my-project
```

The export checks the scenes again. If the code has changed and a scene no longer matches, it stops and says what is missing.

### A video about the whole codebase

```
npm run overview -- examples/my-project
```

The video shows the areas of the codebase and zooms into the 3 to 5 most important features. It takes at most 5 minutes.

**This sends the names of all files and declarations, the Markdown files, and the source files of the chosen features to Anthropic.** Claude is asked once for the plan and once per feature, plus repairs, so it uses more of your limits than a single scene.

The result is `overviews/<title>.draft.json` and a video in `out/my-project/overviews/`. Approve and export it like a scene. For the approval, you also confirm the areas and the choice of features. A codebase without three areas is too small; use `npm run draft` for it.

There is a handwritten example: `npm run export -- examples/payment-retry/overviews/payment-shop.json`.

### Write it by hand

You can also write a scene by hand. The format is described in the [payment retry example](examples/payment-retry/README.md#scene-format-draft).

## Commands

`<path>` is an example folder, which means all its final scenes and overviews, or a single file. Without it, the payment retry example is used.

| Command | What it does |
|---|---|
| `npm run draft -- <folder> ["<topic>"]` | Lets Claude draft a scene and exports a draft video |
| `npm run overview -- <folder>` | Lets Claude draft a video about the whole codebase and exports it |
| `npm run approve -- <draft file>` | Shows a draft and makes it final if you agree |
| `npm run check -- <path>` | Compares scenes with the code; checks reading times and video length |
| `npm run export -- <path>` | Checks scenes and writes `out/<example>/<scene>.mp4` |
| `npm run dev` | Starts the interactive player on a local web server; open the printed address, stop with Ctrl+C |
| `npm run extract -- <project file> [<output.json>]` | Writes the structure found in the code, by default to `out/model.json` |
| `npm test` | Runs the tests |

Git ignores drafts and the `out` folder.

## What the check covers

| Checked automatically | Needs a person |
|---|---|
| Every element exists in the code, unless it is marked as external | Whether the texts are true |
| Every arrow between such elements has a matching relation in the code | Whether the label of an arrow fits |
| Areas of an overview consist of existing files, no file belongs to two, and arrows between areas have a relation in the code | Whether areas and features are well chosen |
| Quotes behind design decisions exist word for word in a comment, Python docstring or Markdown file (required in drafts) | Whether a decision sums up its quote correctly |
| Texts stay long enough to read, and the video takes 30 to 60 seconds, or at most 5 minutes for an overview | Whether the video helps to understand the feature |

Known gaps: only TypeScript and Python are supported, one language per project. Calls of function values, such as callbacks, are not found. In Python, neither are calls on values of unknown type, `cls()`, and decorators without parentheses.

## Documentation

| Document | Purpose |
|---|---|
| [Concept](Architecture-Tour-Design-Decisions.md) | Original concept: positioning, components, research, sources |
| [Decisions](docs/decisions/README.md) | Architecture decision records (ADRs) |
| [Open questions](docs/open-questions.md) | What is undecided, and what it blocks |
| [Payment retry example](examples/payment-retry/README.md) | Invented feature with sample code, and the scene format |
| [Payment retry in Python](examples/payment-retry-python/README.md) | The same feature as a Python project |
| [p-queue example](examples/p-queue/README.md) | Video about code we did not write |
| [Implementation plan](docs/implementation-plan.md) | Next steps, and the milestones of the prototype |
| [User stories](docs/user-stories.md) | Draft stories |
| [Devlog](docs/devlog.md) | Chronological log of work and findings |

## Non-goals (for now)

- Gamification: optional later layer
- A pure PR-review tool
- Manually maintained diagrams
