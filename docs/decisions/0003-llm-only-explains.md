# 0003: The LLM only explains; facts are extracted deterministically

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

LLM-generated architecture views are error-prone, and a wrong explanation is worse than none for someone learning a codebase.

## Decision

The LLM may name, group and explain. Every structural claim is checked against deterministically extracted facts.

## Alternatives

- Letting the LLM infer the structure: rejected because of its error rate.

## Consequences

- Structural claims must be machine-checkable, for example by referencing node and edge IDs instead of appearing only in prose.
- What happens to a claim that fails the check (drop, flag, regenerate) is still to be defined.
- Rationale cannot be checked this way. It needs a human source or approval (O10).
