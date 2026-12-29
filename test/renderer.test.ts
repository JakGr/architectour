import { describe, expect, it } from "vitest";
import layoutJson from "../examples/payment-retry/layout.json";
import sceneJson from "../examples/payment-retry/scene.json";
import { calloutBox, render } from "../src/renderer/render.ts";
import { measure, wrap } from "../src/renderer/text.ts";
import { stateAt, totalDuration } from "../src/renderer/timeline.ts";
import type { Scene } from "../src/renderer/types.ts";
import { validate } from "../src/renderer/validate.ts";

const { scene, layout } = validate(sceneJson, layoutJson);
const total = totalDuration(scene);
const times = Array.from({ length: total * 10 + 1 }, (_, i) => i / 10);

describe("render", () => {
  it("returns the same SVG for the same t, in any order", () => {
    const forward = times.map((t) => render(scene, layout, t));
    const backward = times.toReversed().map((t) => render(scene, layout, t));
    expect(backward.toReversed()).toEqual(forward);
  });

  it("does not modify its input", () => {
    const before = JSON.stringify([scene, layout]);
    render(scene, layout, 20);
    expect(JSON.stringify([scene, layout])).toBe(before);
  });

  it("never writes invalid numbers", () => {
    for (const t of times) expect(render(scene, layout, t)).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("escapes text from the scene", () => {
    const svg = render({ ...scene, title: `<script>"&` }, layout, 0);
    expect(svg).toContain("&lt;script&gt;&quot;&amp;");
    expect(svg).not.toContain("<script>");
  });

  it("moves a dot along a flow, but not with reduced motion", () => {
    expect(render(scene, layout, 6.5)).toContain("<circle");
    expect(render(scene, layout, 6.5, { reducedMotion: true })).not.toContain("<circle");
  });
});

describe("timeline", () => {
  it("keeps elements visible after their scene", () => {
    expect(stateAt(scene, 0, false).shown.get("payment")).toBeUndefined();
    expect(stateAt(scene, total, false).shown.get("payment")).toBe(1);
  });

  it("ends dimming and highlights with the scene", () => {
    expect(stateAt(scene, 27, false).dimmed.get("queue")).toBe(1);
    expect(stateAt(scene, 28, false).highlighted.get("queue") ?? 0).toBe(0);
    expect(stateAt(scene, 29, false).dimmed.get("queue") ?? 0).toBe(0);
    expect(stateAt(scene, 29, false).highlighted.get("queue")).toBe(1);
  });

  it("marks a failed call after its trip, until the relation is used again", () => {
    // The call starts at 9.5 s and takes 1.1 s. The relation is used again at 16.7 s.
    const at = (t: number) => stateAt(scene, t, false);
    expect(at(10).flows.has("payment-provider")).toBe(true);
    expect(at(10).failed.get("payment-provider") ?? 0).toBe(0);
    expect(at(12).failed.get("payment-provider")).toBe(1);
    expect(at(17).flows.has("payment-provider")).toBe(true);
    expect(at(17).failed.get("payment-provider") ?? 0).toBe(0);
  });

  it("shows a failure mark even if the scene is short, and ends it with the scene", () => {
    const step = (id: string, actions: Scene["scenes"][number]["actions"]) => ({ id, duration: 1, actions });
    const short: Scene = {
      ...scene,
      scenes: [step("a", [{ at: 0, type: "fail", targets: ["payment-provider"] }]), step("b", [])],
    };
    expect(stateAt(short, 0.75, false).failed.get("payment-provider")).toBe(1);
    expect(stateAt(short, 1, false).failed.get("payment-provider") ?? 0).toBe(0);
  });

  it("never shows two text boxes at once", () => {
    for (const t of times) expect(stateAt(scene, t, false).callouts.length).toBeLessThanOrEqual(1);
  });

  it("uses only full steps with reduced motion", () => {
    for (const t of times) {
      const { shown, dimmed, highlighted, failed, callouts } = stateAt(scene, t, true);
      const levels = [...shown.values(), ...dimmed.values(), ...highlighted.values(), ...failed.values(), ...callouts.map((c) => c.opacity)];
      expect(levels.every((level) => level === 1)).toBe(true);
    }
  });
});

describe("text", () => {
  it("wraps lines to the given width without losing words", () => {
    const text = "After a timeout, the check can miss a charge still in progress.";
    const result = wrap(text, 300, 28, 400);
    expect(result.length).toBeGreaterThan(1);
    expect(result.join(" ")).toBe(text);
    for (const line of result) expect(measure(line, 28, 400)).toBeLessThanOrEqual(300);
  });

  it("keeps text boxes on the canvas and off all nodes", () => {
    for (const action of scene.scenes.flatMap((s) => s.actions)) {
      if (action.type !== "text" && action.type !== "decision") continue;
      const { rect } = calloutBox(action, layout);
      expect(rect.x + rect.width).toBeLessThanOrEqual(layout.width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(layout.height);
      for (const [id, node] of Object.entries(layout.nodes)) {
        const overlaps =
          rect.x < node.x + node.width &&
          node.x < rect.x + rect.width &&
          rect.y < node.y + node.height &&
          node.y < rect.y + rect.height;
        expect(overlaps, `${JSON.stringify(action)} covers ${id}`).toBe(false);
      }
    }
  });
});

describe("validate", () => {
  it("lists every unresolved reference", () => {
    const broken = structuredClone(sceneJson);
    broken.relations[0]!.to = "nobody";
    broken.scenes[0]!.actions[0]!.targets = ["ghost"];
    const { queue: _, ...nodes } = layoutJson.nodes;
    const run = () => validate(broken, { ...layoutJson, nodes });
    expect(run).toThrow(/unknown element "nobody"/);
    expect(run).toThrow(/unknown target "ghost"/);
    expect(run).toThrow(/"queue" has no position/);
  });
});
