# ArchitekTour Agent

Turns the architecture of an existing codebase into short, animated explanations, so people can understand and keep working on code they did not write (AI-generated or human-written).

**Status:** first prototype in progress. The browser player (M1), the MP4 export (M2), the extractor for TypeScript (M3), the checker (M4), the automatic layout (M5) and scene drafts by Claude (M6) work.

## Run it

Needs Node.js. The export also needs Microsoft Edge, and ffmpeg on the PATH.

```
npm install
npm run dev     # starts a local server; open the printed address
npm run export  # writes out/payment-retry/payment-retry.mp4, without a server
npm run check   # compares the scene with the sample code; the export does this too
npm run extract # writes the system model of the sample code to out/model.json
npm test

npm run export -- examples/p-queue   # check and export take an example folder or a single scene file
```

### Let Claude draft a scene

Needs [Claude Code](https://claude.com/claude-code) with a login. **This sends the code to Anthropic.** Put a TypeScript project into `<folder>/code`, with its `tsconfig.json`. A folder can have any number of scenes, one file each in `<folder>/scenes`.

```
npm run draft -- <folder> "<topic>"                   # writes scenes/<title>.draft.json and a draft video in out/
npm run approve -- <folder>/scenes/<title>.draft.json # shows all texts; makes the draft final if you agree
```

Neither command overwrites an existing scene. Git ignores drafts.

## Documentation

| Document | Purpose |
|---|---|
| [Concept](Architecture-Tour-Design-Decisions.md) | Original concept: positioning, components, research, sources |
| [Decisions](docs/decisions/README.md) | Architecture decision records (ADRs) |
| [Open questions](docs/open-questions.md) | What is undecided, and what it blocks |
| [Payment retry example](examples/payment-retry/README.md) | Invented feature with sample code and draft scene JSON |
| [p-queue example](examples/p-queue/README.md) | Video about code we did not write |
| [Implementation plan](docs/implementation-plan.md) | Milestones up to the first prototype and beyond |
| [User stories](docs/user-stories.md) | Draft stories |
| [Devlog](docs/devlog.md) | Chronological log of work and findings |

## Non-goals (for now)

- Gamification: optional later layer
- A pure PR-review tool
- Manually maintained diagrams
