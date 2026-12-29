import { describe, expect, it } from "vitest";
import pQueueJson from "../examples/p-queue/scenes/priorities.json";
import sceneJson from "../examples/payment-retry/scenes/payment-retry.json";
import { computeLayout } from "../src/layout/layout.ts";
import { calloutHeight } from "../src/renderer/render.ts";
import { measure } from "../src/renderer/text.ts";
import type { Rect, Scene } from "../src/renderer/types.ts";
import { validate } from "../src/renderer/validate.ts";

/** A made-up scene with a text and a decision on every element. */
function sceneOf(relations: [string, string][], count: number): Scene {
  const ids = Array.from({ length: count }, (_, i) => `e${i}`);
  return {
    formatVersion: "0.1",
    title: "Test",
    elements: ids.map((id) => ({ id, label: `Element ${id}`, kind: "component" })),
    relations: relations.map(([from, to], i) => ({ id: `r${i}`, from, to, label: "calls" })),
    scenes: ids.map((id) => ({
      id: `s-${id}`,
      duration: 10,
      actions: [
        { at: 0, type: "text", text: "A text without an anchor that explains the whole picture." },
        { at: 5, type: "text", anchor: id, text: "This element does something that is worth explaining." },
      ],
    })),
  };
}

const scenes: Record<string, Scene> = {
  "payment retry": validate(sceneJson),
  "p-queue": validate(pQueueJson),
  chain: sceneOf([["e0", "e1"], ["e1", "e2"], ["e2", "e3"], ["e3", "e4"]], 5),
  star: sceneOf([["e0", "e1"], ["e0", "e2"], ["e0", "e3"], ["e0", "e4"]], 5),
  "both directions": sceneOf([["e0", "e1"], ["e1", "e0"], ["e1", "e2"], ["e0", "e2"]], 3),
  "single element": sceneOf([], 1),
  "eight elements": sceneOf([["e0", "e1"], ["e0", "e2"], ["e1", "e3"], ["e2", "e4"], ["e3", "e5"], ["e4", "e6"], ["e6", "e7"], ["e7", "e0"]], 8),
};

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe.each(Object.entries(scenes))("%s", (_, scene) => {
  const layout = computeLayout(scene);
  const nodes = Object.values(layout.nodes);
  const canvas = { x: 0, y: 0, width: layout.width, height: layout.height };
  const onCanvas = (r: Rect) =>
    r.x >= 0 && r.y >= 0 && r.x + r.width <= canvas.width && r.y + r.height <= canvas.height;

  it("keeps elements apart and on the canvas", () => {
    expect(nodes).toHaveLength(scene.elements.length);
    for (const [i, node] of nodes.entries()) {
      expect(onCanvas(node)).toBe(true);
      for (const other of nodes.slice(i + 1)) expect(overlap(node, other)).toBe(false);
    }
    for (const element of scene.elements) {
      expect(measure(element.label, 34, 700)).toBeLessThan(layout.nodes[element.id]!.width);
    }
  });

  it("keeps text boxes on the canvas and off elements and the title", () => {
    for (const action of scene.scenes.flatMap((s) => s.actions)) {
      if (action.type !== "text" && action.type !== "decision") continue;
      const slot = action.anchor === undefined ? layout.defaultCallout : layout.callouts[action.anchor]!;
      const box = { ...slot, height: calloutHeight(action, slot.width) };
      expect(onCanvas(box)).toBe(true);
      expect(box.y).toBeGreaterThanOrEqual(110);
      for (const node of nodes) expect(overlap(box, node)).toBe(false);
    }
  });

  it("keeps text boxes off the labels of arrows", () => {
    for (const action of scene.scenes.flatMap((s) => s.actions)) {
      if (action.type !== "text" && action.type !== "decision") continue;
      const slot = action.anchor === undefined ? layout.defaultCallout : layout.callouts[action.anchor]!;
      const box = { ...slot, height: calloutHeight(action, slot.width) };
      for (const { id, label = "" } of scene.relations) {
        const { x, y } = layout.edges[id]!.label;
        const width = measure(label, 26, 400);
        expect(overlap(box, { x: x - width / 2, y: y - 13, width, height: 26 }), `covers ${id}`).toBe(false);
      }
    }
  });

  it("does not lead arrows through other elements", () => {
    for (const relation of scene.relations) {
      const { bends, label } = layout.edges[relation.id]!;
      for (const point of [...bends, label]) {
        for (const node of nodes) expect(overlap({ ...point, width: 0, height: 0 }, node)).toBe(false);
      }
    }
  });

  it("is the same every time", () => {
    expect(computeLayout(scene)).toEqual(layout);
  });
});

it("refuses a scene that would become unreadable", () => {
  const relations = Array.from({ length: 29 }, (_, i): [string, string] => ["e0", `e${i + 1}`]);
  expect(() => computeLayout(sceneOf(relations, 30))).toThrow(/too many elements/);
});
