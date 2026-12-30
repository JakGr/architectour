import { areaOf, overviewScene } from "./overview.ts";
import type { ElementKind, Overview, Scene } from "./types.ts";

const KINDS: ElementKind[] = ["component", "database", "queue", "external"];
const TARGET_ACTIONS = ["show", "dim", "highlight", "flow", "fail"];

/**
 * Checks what layout and renderer rely on: known kinds and actions, and resolvable IDs. Throws one
 * error listing all problems.
 */
export function validate(input: unknown): Scene {
  const scene = input as Scene;
  report("scene", problemsIn(scene, KINDS));
  return scene;
}

export function isOverview(content: Scene | Overview): content is Overview {
  return "features" in content;
}

/** The same for an overview, with all its features. */
export function validateOverview(input: unknown): Overview {
  const overview = input as Overview;
  const areas = new Set(overview.areas.map((area) => area.id));
  const shown = new Set(overview.intro.flatMap((step) => step.actions.flatMap((a) => (a.type === "show" ? a.targets : []))));
  report("overview", [
    // The steps after the intro are generated, so only the intro can contain mistakes.
    ...problemsIn({ ...overviewScene({ ...overview, features: [] }), scenes: overview.intro }, ["area"]),
    ...overview.areas.filter(({ id }) => !shown.has(id)).map(({ id }) => `Area "${id}" is never shown in the intro`),
    ...overview.features.flatMap((feature) => {
      const name = `Feature "${feature.title}"`;
      const unknown = areas.has(feature.area) ? [] : [`${name} refers to unknown area "${feature.area}"`];
      const scene = { formatVersion: overview.formatVersion, ...feature };
      const starts = feature.elements.some((e) => e.ref !== undefined && areaOf(e.ref, overview.areas)?.id === feature.area);
      if (areas.has(feature.area) && !starts) unknown.push(`${name} has no element of its area "${feature.area}"`);
      return [...unknown, ...problemsIn(scene, KINDS).map((problem) => `${name}: ${problem}`)];
    }),
  ]);
  return overview;
}

function report(what: string, problems: string[]): void {
  if (problems.length > 0) throw new Error(`Invalid ${what}:\n- ${problems.join("\n- ")}`);
}

function problemsIn(scene: Scene, kinds: ElementKind[]): string[] {
  const problems: string[] = [];

  const ids = new Set<string>();
  for (const { id } of [...scene.elements, ...scene.relations]) {
    if (ids.has(id)) problems.push(`Duplicate ID "${id}"`);
    ids.add(id);
  }
  const elements = new Set(scene.elements.map((e) => e.id));
  const relations = new Set(scene.relations.map((r) => r.id));

  for (const element of scene.elements) {
    if (!kinds.includes(element.kind)) problems.push(`Element "${element.id}" has unknown kind "${element.kind}"`);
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

  return problems;
}
