# Example: Payment Retry

An **invented** feature for the video prototype. The code in [code/](code/) was written for it.

**Feature:** when the payment provider times out during checkout, the shop retries the payment without charging the customer twice.

| Decision | Choice | Alternative | Reason |
|---|---|---|---|
| A | One idempotency key per order | Check for an existing charge first | After a timeout, the check can miss a charge still in progress |
| B | Retry from a queue | Retry inside the request | The customer does not wait, and retries survive a restart |

## Code

```
node examples/payment-retry/code/src/main.ts
```

The demo provider charges the customer, but its first answer gets lost. The worker retries with the same key, so there is one charge.

Simplifications: orders and queue are JSON files for a single process, the caller decides when the worker runs, and there is no limit on retries.

In the scene the queue delivers to the worker. In the code the worker asks the queue, so the call goes the other way.

## Overview format (draft)

[overviews/payment-shop.json](overviews/payment-shop.json) explains the whole codebase in one video.

- `areas` are the boxes of the overview. `files` lists files or folders, relative to the folder of the project file. A file may belong to one area only; files without an area are allowed, and the check lists them.
- `relations` connect areas. Each needs at least one relation in the code between their files, or in the opposite direction with `reversed`.
- `intro` contains scenes about the areas. It has to show all of them.
- `features` have the content of a scene file, plus the `area` that the camera zooms into. At least one element must come from this area. Elements of other areas are marked automatically.
- Zooms, pauses and ticks are generated. They add 4.5 seconds per feature, and 2.5 seconds at the end.

## Scene format (draft)

[scenes/payment-retry.json](scenes/payment-retry.json) is a first draft of the format, not a stable schema.

- `elements` and `relations` list everything used in any scene, so the layout can be computed once ([ADR 0008](../../docs/decisions/0008-one-layout-per-feature.md)). Positions are not part of the format; they are computed ([ADR 0011](../../docs/decisions/0011-dagre-for-layout.md)).
- `code` is the project file of the explained code. `ref` links an element to an ID in the system model, and a relation to a call between two such IDs (`kind` selects another relation, such as `creates`). Only elements of kind `external` may omit it.
- `reversed` says that the code relation points against the arrow. Here the worker asks the queue, while the scene shows the queue delivering.
- `scenes` run one after another. `duration` and `at` are in seconds; `at` is relative to the start of the scene.
- `actions` use a small effect vocabulary: `show`, `dim`, `highlight`, `flow`, `fail`, `text`, `decision`. `targets` are element or relation IDs.
- A relation appears together with its two elements, unless a `show` action names it.
- The `source` of a decision quotes the comment or Markdown file where a person wrote down the reason. Drafts by an LLM must have one, and the checker looks for the quote.
- Highlights and dimming last until the end of the scene. Shown elements stay visible.
- `fail` is a call without a successful result, for example a timeout. The call still travels to its target, because it may have arrived; then the relation is marked as failed until it is used again or the scene ends.
- A text stays visible until the next text or the end of the scene.
- Reading time is estimated as 1 second plus 1 second per 3 words. This is an assumption to test in the prototype. The checker rejects texts that disappear sooner.
