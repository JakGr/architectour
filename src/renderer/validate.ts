import type { Layout, Scene } from "./types.ts";

const KINDS = ["component", "database", "queue", "external"];
const TARGET_ACTIONS = ["show", "dim", "highlight", "flow", "fail"];

/**
 * Checks what the renderer relies on: known kinds and actions, resolvable IDs, and a position for
 * everything that is drawn. Throws one error listing all problems.
 */
export function validate(sceneInput: unknown, layoutInput: unknown): { scene: Scene; layout: Layout } {
  const scene = sceneInput as Scene;
  const layout = layoutInput as Layout;
  const problems: string[] = [];

  const ids = new Set<string>();
  for (const { id } of [...scene.elements, ...scene.relations]) {
    if (ids.has(id)) problems.push(`Duplicate ID "${id}"`);
    ids.add(id);
  }
  const elements = new Set(scene.elements.map((e) => e.id));
  const relations = new Set(scene.relations.map((r) => r.id));

  for (const element of scene.elements) {
    if (!KINDS.includes(element.kind)) problems.push(`Element "${element.id}" has unknown kind "${element.kind}"`);
    if (!layout.nodes[element.id]) problems.push(`Element "${element.id}" has no position in the layout`);
  }
  for (const relation of scene.relations) {
    for (const end of [relation.from, relation.to]) {
      if (!elements.has(end)) problems.push(`Relation "${relation.id}" refers to unknown element "${end}"`);
    }
  }
  for (const step of scene.scenes) {
    if (!(step.duration > 0)) problems.push(`Scene "${step.id}" needs a duration above 0`);
    for (const action of step.actions) {
      const where = `Scene "${step.id}", ${action.type} at ${action.at}`;
      if (!(action.at >= 0 && action.at < step.duration)) problems.push(`${where}: starts outside the scene`);
      if (action.type === "text" || action.type === "decision") {
        if (action.anchor === undefined) continue;
        if (!elements.has(action.anchor)) problems.push(`${where}: unknown anchor "${action.anchor}"`);
        else if (!layout.callouts[action.anchor]) {
          problems.push(`${where}: no text box position for "${action.anchor}" in the layout`);
        }
      } else if (TARGET_ACTIONS.includes(action.type)) {
        for (const target of action.targets) {
          const relationOnly = action.type === "flow" || action.type === "fail";
          const known = relationOnly ? relations.has(target) : ids.has(target);
          if (!known) problems.push(`${where}: unknown target "${target}"`);
        }
      } else {
        problems.push(`${where}: unknown action type`);
      }
    }
  }

  if (problems.length > 0) throw new Error(`Invalid scene:\n- ${problems.join("\n- ")}`);
  return { scene, layout };
}
