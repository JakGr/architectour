const text = { type: "string", minLength: 1 };
const at = { type: "number", minimum: 0 };

function object(properties: Record<string, object>, optional: string[] = []): object {
  const required = Object.keys(properties).filter((name) => !optional.includes(name));
  return { type: "object", properties, required, additionalProperties: false };
}

const shortTitle = { type: "string", minLength: 1, maxLength: 50 };
const simpleActions = [
  object({
    at,
    type: { enum: ["show", "dim", "highlight", "flow", "fail"] },
    targets: { type: "array", minItems: 1, items: text },
  }),
  object({ at, type: { const: "text" }, text, anchor: text }, ["anchor"]),
];

function steps(minItems: number, actions: object[]): object {
  return {
    type: "array",
    minItems,
    items: object({
      id: text,
      duration: { type: "number", exclusiveMinimum: 0 },
      actions: { type: "array", items: { anyOf: actions } },
    }),
  };
}

/**
 * The first stage of an overview. Fewer than three areas or features are allowed, so that the LLM
 * can say that the codebase is too small.
 */
export const PLAN_SCHEMA = object({
  title: shortTitle,
  areas: {
    type: "array",
    maxItems: 7,
    items: object({
      id: text,
      label: { type: "string", minLength: 1, maxLength: 24 },
      summary: { type: "string", minLength: 1, maxLength: 60 },
      files: { type: "array", minItems: 1, items: text },
    }),
  },
  relations: {
    type: "array",
    items: object(
      { id: text, from: text, to: text, label: { type: "string", minLength: 1, maxLength: 20 }, reversed: { type: "boolean" } },
      ["reversed"],
    ),
  },
  intro: steps(1, simpleActions),
  features: {
    type: "array",
    maxItems: 5,
    items: object({ area: text, title: shortTitle, topic: text, files: { type: "array", minItems: 1, items: text } }),
  },
});

/** What the LLM has to return: a scene without the fields that we fill in ourselves. */
export const DRAFT_SCHEMA = object({
  title: shortTitle,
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
  scenes: steps(3, [
    ...simpleActions,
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
  ]),
});
