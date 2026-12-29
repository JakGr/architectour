# ArchitekTour Agent

Turns the architecture of an existing codebase into short, animated explanations, so people can understand and keep working on code they did not write (AI-generated or human-written).

**Status:** first prototype in progress. The renderer and browser player work (M1); there is no MP4 export or code extraction yet.

## Run the player

Needs Node.js.

```
npm install
npm run dev     # starts a local server; open the printed address
npm test
```

## Documentation

| Document | Purpose |
|---|---|
| [Concept](Architecture-Tour-Design-Decisions.md) | Original concept: positioning, components, research, sources |
| [Decisions](docs/decisions/README.md) | Architecture decision records (ADRs) |
| [Open questions](docs/open-questions.md) | What is undecided, and what it blocks |
| [Payment retry example](examples/payment-retry/README.md) | Invented feature and draft scene JSON for the video prototype |
| [Implementation plan](docs/implementation-plan.md) | Milestones up to the first prototype and beyond |
| [User stories](docs/user-stories.md) | Draft stories |
| [Devlog](docs/devlog.md) | Chronological log of work and findings |

## Non-goals (for now)

- Gamification: optional later layer
- A pure PR-review tool
- Manually maintained diagrams
