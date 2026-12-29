# Project conventions

- Everything in this repo is written in English (docs, code, comments, commit messages), even when the chat is in German.
- Settled decisions live in `docs/decisions/`. Check them before proposing a design. To change an accepted decision, write a new ADR that supersedes it.
- Do not record a decision as `Accepted` unless the user has made it. Use `Proposed` for recommendations.
- When an open question is answered, update `docs/open-questions.md` and add an ADR if the answer is architectural.
- Add a `docs/devlog.md` entry (newest first) after meaningful work: what was done, what was learned, what is next.
- Keep facts, assumptions and open questions clearly separated.

# Ask the user first

- Before installing anything: programs, npm packages or other dependencies.
- Before starting any server, including short local ones for tests. Name the port and address, and stop the server afterwards. A yes covers that one start only.
- Before doing anything outside this project folder.
