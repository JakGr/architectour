const text = { type: "string", minLength: 1 };
const at = { type: "number", minimum: 0 };

function object(properties: Record<string, object>, optional: string[] = []): object {
  const required = Object.keys(properties).filter((name) => !optional.includes(name));
  return { type: "object", properties, required, additionalProperties: false };
}

/** What the LLM has to return: a scene without the fields that we fill in ourselves. */
export const DRAFT_SCHEMA = object({
  title: { type: "string", minLength: 1, maxLength: 50 },
  elements: {
    type: "array",
    minItems: 2,
    maxItems: 8,
    items: object(
      {
        id: text,
        label: { type: "string", minLength: 1, maxLength: 24 },
        kind: { enum: ["component", "database", "queue", "external"] },
        ref: text,
      },
      ["ref"],
    ),
  },
  relations: {
    type: "array",
    items: object(
      {
        id: text,
        from: text,
        to: text,
        label: { type: "string", minLength: 1, maxLength: 20 },
        reversed: { type: "boolean" },
        ref: object(
          { from: text, to: text, kind: { enum: ["calls", "creates", "implements", "extends", "imports"] } },
          ["kind"],
        ),
      },
      ["reversed", "ref"],
    ),
  },
  scenes: {
    type: "array",
    minItems: 3,
    items: object({
      id: text,
      duration: { type: "number", exclusiveMinimum: 0 },
      actions: {
        type: "array",
        items: {
          anyOf: [
            object({
              at,
              type: { enum: ["show", "dim", "highlight", "flow", "fail"] },
              targets: { type: "array", minItems: 1, items: text },
            }),
            object({ at, type: { const: "text" }, text, anchor: text }, ["anchor"]),
            object(
              {
                at,
                type: { const: "decision" },
                anchor: text,
                choice: text,
                alternative: text,
                reason: text,
                source: object({ file: text, quote: text }),
              },
              ["anchor"],
            ),
          ],
        },
      },
    }),
  },
});
