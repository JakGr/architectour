import type { ModelNode, SystemModel } from "../extractor/model.ts";
import { textEnd, totalDuration } from "../renderer/timeline.ts";
import type { Relation, Scene, SceneStep } from "../renderer/types.ts";

/** Limits from ADR 0006, in seconds. */
const MIN_DURATION = 30;
const MAX_DURATION = 60;
/** Estimated reading speed. An assumption, see examples/payment-retry/README.md. */
const WORDS_PER_SECOND = 3;
const SECONDS_TO_NOTICE = 1;

/**
 * Compares a scene with the facts from the code and with the time limits. Returns one message per
 * problem. Expects a scene that validate() has accepted.
 */
export function check(scene: Scene, model: SystemModel): string[] {
  return [...checkStructure(scene, model), ...checkLength(scene), ...checkReadingTimes(scene.scenes)];
}

/** The part of the check that does not depend on the length of the video. */
export function checkStructure(scene: Pick<Scene, "elements" | "relations">, model: SystemModel): string[] {
  return [...checkElements(scene, model), ...checkRelations(scene, model)];
}

function checkElements(scene: Pick<Scene, "elements">, model: SystemModel): string[] {
  return scene.elements.flatMap((element) => {
    const name = `Element "${element.id}"`;
    if (element.ref === undefined) {
      return element.kind === "external" ? [] : [`${name} has no "ref" to the code. Only external elements may omit it`];
    }
    return model.nodes.some((node) => node.id === element.ref) ? [] : [`${name}: ${missing(element.ref, model)}`];
  });
}

function checkRelations(scene: Pick<Scene, "elements" | "relations">, model: SystemModel): string[] {
  const nodes = new Map(model.nodes.map((node) => [node.id, node]));
  const elementRefs = new Map(scene.elements.map((element) => [element.id, element.ref]));

  return scene.relations.flatMap((relation) => {
    const name = `Relation "${relation.id}"`;
    const { from, to } = codeDirection(relation);
    const fromRef = elementRefs.get(from);
    const toRef = elementRefs.get(to);
    const { ref } = relation;
    if (ref === undefined) {
      // Without code at one end there is nothing to compare; checkElements() allows this for external elements only.
      const checkable = fromRef !== undefined && toRef !== undefined;
      return checkable ? [`${name} has no "ref" to the code`] : [];
    }

    const unknown = [ref.from, ref.to].filter((id) => !nodes.has(id));
    if (unknown.length > 0) return unknown.map((id) => `${name}: ${missing(id, model)}`);

    const problems: string[] = [];
    const ends = [
      { id: ref.from, element: from, elementRef: fromRef },
      { id: ref.to, element: to, elementRef: toRef },
    ];
    for (const { id, element, elementRef } of ends) {
      if (elementRef !== undefined && nodes.has(elementRef) && !isInside(id, elementRef, nodes)) {
        problems.push(`${name}: "${id}" is not part of element "${element}" ("${elementRef}")`);
      }
    }
    const kind = ref.kind ?? "calls";
    const exists = (a: string, b: string) => model.edges.some((e) => e.from === a && e.to === b && e.kind === kind);
    if (!exists(ref.from, ref.to)) {
      const hint = exists(ref.to, ref.from) ? ". The code has the opposite direction" : "";
      problems.push(`${name}: the code has no "${kind}" from "${ref.from}" to "${ref.to}"${hint}`);
    }
    return problems;
  });
}

/** The elements at the ends of the code relation, which may point against the arrow in the scene. */
export function codeDirection(relation: Pick<Relation, "from" | "to" | "reversed">): { from: string; to: string } {
  return relation.reversed ? { from: relation.to, to: relation.from } : relation;
}

function isInside(id: string, container: string, nodes: Map<string, ModelNode>): boolean {
  for (let current: string | undefined = id; current !== undefined; current = nodes.get(current)?.parent) {
    if (current === container) return true;
  }
  return false;
}

/** Names what is there instead, because the usual cause is a renamed or moved declaration. */
function missing(id: string, model: SystemModel): string {
  const file = id.split("#")[0]!;
  const known = model.nodes.filter((node) => node.file === file && node.kind !== "file").map((node) => node.id);
  const fileExists = model.nodes.some((node) => node.id === file);
  const hint = !fileExists ? `there is no file "${file}"` : `the file contains ${known.join(", ") || "no declarations"}`;
  return `"${id}" is not in the code; ${hint}`;
}

function checkLength(scene: Scene): string[] {
  const total = totalDuration(scene);
  if (total >= MIN_DURATION && total <= MAX_DURATION) return [];
  return [`The video takes ${seconds(total)}, allowed are ${MIN_DURATION} to ${MAX_DURATION} s`];
}

export function checkReadingTimes(steps: SceneStep[]): string[] {
  const problems: string[] = [];
  for (const step of steps) {
    for (const action of step.actions) {
      if (action.type !== "text" && action.type !== "decision") continue;
      const text = action.type === "text" ? action.text : `${action.choice} ${action.alternative} ${action.reason}`;
      const needed = SECONDS_TO_NOTICE + text.split(/\s+/).filter(Boolean).length / WORDS_PER_SECOND;
      const visible = textEnd(step, action) - action.at;
      // The tolerance absorbs rounding errors of the subtraction.
      if (visible < needed - 0.001) {
        problems.push(
          `Scene "${step.id}", ${action.type} at ${action.at}: visible for ${seconds(visible)}, reading takes about ${seconds(needed)}`,
        );
      }
    }
  }
  return problems;
}

export function seconds(value: number): string {
  return `${Math.round(value * 10) / 10} s`;
}
