# 0013: Analyse Python with tree-sitter and Pyright

- **Status:** Accepted
- **Date:** 2026-12-30
- **Scope:** prototype

## Context

Python is the second analysed language. It needs its own extractor ([0010](0010-typescript-compiler-api-first.md)). A relation in the model must be a fact ([0003](0003-llm-only-explains.md)), so for a call such as `self.queue.enqueue()` the extractor has to know what `queue` is. Python is not installed on the development machine.

## Decision

tree-sitter reads the syntax: declarations, calls, imports and base classes. Pyright then says which declaration each name refers to. Both are npm packages and run in Node.js. Names that Pyright cannot resolve are left out.

Pyright runs as a child process and is controlled through standard input and output. It opens no port and ends after each analysis.

## Alternatives

- **tree-sitter alone:** does not resolve names, so relations would be guesses.
- **The `ast` module of Python:** does not resolve names either, and needs an installed Python.
- **Pyright alone:** its language server does not give us the syntax tree, for example which name is a base class.
- **SCIP or another language server:** not evaluated.

## Consequences

- Users need no Python and do not have to install the dependencies of the analysed project.
- Code without type hints gives fewer relations.
- Pyright normally looks for Python and runs it. We give it a path that does not exist, so nothing from the analysed project is started. This must be checked again when Pyright is updated.
- Extractors are now asynchronous, because Pyright only answers asynchronously.
- The project file decides the language: `tsconfig.json` or `pyproject.toml`. One project has one language.
- A client for the Language Server Protocol now exists, which may help with O7.
