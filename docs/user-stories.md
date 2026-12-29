# User Stories

**All stories are drafts** derived from the concept. None has been validated with users, and the target group is still open (O2). If this file grows too large, split it into one file per story.

## US-1: Understand a feature quickly

As a developer new to a codebase, I want a video of at most one minute about one sub-feature, so that I know the involved components and the flow before I read the code.

- The video shows the involved components, the flow and the consequences for further work.
- Every text box stays visible long enough to read.

## US-2: Understand why it was built this way

As a developer changing a feature, I want to see its design decisions, so that I do not undo them by accident.

- Each decision shows choice, alternative and reason.

## US-3: Trust the explanation

As a developer working on AI-generated code, I want structural claims to be checked against the code, so that I can rely on them.

- No structural claim is shown as fact unless it matches the extracted model.

## US-4: Explore in the IDE

As a VS Code user, I want to step through the same explanation interactively and jump to the code, so that I can go deeper where I need to.

- Live player and video show the same scenes.
- Reduced motion is respected.

## US-5: Keep intent attached to code

As a maintainer, I want to record intent and rationale separately from the extracted structure, so that re-extraction does not overwrite it.
