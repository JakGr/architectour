# Example: p-queue

A video about code we did not write: [p-queue](https://github.com/sindresorhus/p-queue) 10.0.0, commit `7f272ab`, by Sindre Sorhus and contributors, MIT license ([code/license](code/license)).

`code/source/` is an unmodified copy. Only `code/tsconfig.json` is ours; the original extends a package we do not install. We read the code and never run it.

**Topic:** how a task gets into the queue, and which one runs next.

## Where the claims come from

The checker confirms elements and relations. It cannot confirm the texts, so here are their sources:

| Claim | Source |
|---|---|
| Start the task, then emit the event | Comment in `#startNextTask`, `code/source/index.ts:541` |
| Move a start index past taken tasks | Comment on `#queue`, `code/source/priority-queue.ts:15`. The alternative follows from it but is not named there |
| Binary search only if needed | `enqueue`, `code/source/priority-queue.ts:58`: tasks that belong at the end are appended |
| Own queue class | Option `queueClass`, `code/source/options.ts:60` |

The relations with "Your code" are external and therefore not checked.
