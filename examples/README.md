# Examples

Add a codebase that you want to explore. Each one gets its own folder:

```
examples/my-project/
  code/      the codebase, with its project file directly inside
  scenes/    created by npm run draft
  overviews/ created by npm run overview
```

## Requirements for the codebase

**Required**

- **Language:** TypeScript (`.ts`, `.tsx`) or Python (`.py`). Other files, including JavaScript, are not analysed.
- **One project file** directly in `code/`. It decides the language:
  - TypeScript: `tsconfig.json`, which must include the source files. If it extends a package that is not installed, replace it with a simple one, as in [p-queue](p-queue/code/tsconfig.json).
  - Python: `pyproject.toml`. It may be empty.
- **Not both project files.** If the project has both, copy only the part in one language.
- **Size:** at most 400,000 characters for `npm run draft`, counting the analysed source files and all Markdown files in `code/`. For a larger project, copy only the part you want to explain. `npm run overview` has this limit per feature instead, and once for the list of files and declarations.
- **No secrets, and permission to share:** `npm run draft` and `npm run overview` send these files to Anthropic. Remove passwords and keys, and do not use confidential code without permission.

**Recommended**

- **Named classes and functions that call each other.** They become the boxes and arrows of the video. Calls of function values, such as callbacks, are not found.
- **Type hints in Python.** Without them, many calls cannot be assigned.
- **Reasons in comments, docstrings or Markdown files.** A draft may only show a design decision if it can quote where a person wrote down the reason.
- **No tests or generated code,** unless the video should cover them. For Python, every `.py` file in `code/` is read, except in hidden folders and virtual environments.
- **No `.git` folder.** Copy a cloned project without it.

**Not needed**

- Installed dependencies, an installed Python, or code that runs. The code is only read, never run.

The next steps are described in the [main README](../README.md#make-a-video-about-your-own-code).
