import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import overviewJson from "../examples/payment-retry/overviews/payment-shop.json";
import { findScenes, videoPath } from "../src/checker/load.ts";
import { checkOverview, filesWithoutArea } from "../src/checker/overview.ts";
import { saveDraft } from "../src/drafter/draft.ts";
import { draftOverview } from "../src/drafter/overview.ts";
import { extractTypeScript } from "../src/extractor/typescript.ts";
import { makeFilm } from "../src/film.ts";
import { computeOverviewLayouts } from "../src/layout/layout.ts";
import { featureScenes } from "../src/renderer/overview.ts";
import type { Overview, Rect } from "../src/renderer/types.ts";
import { validateOverview } from "../src/renderer/validate.ts";

const FOLDER = "examples/payment-retry";
const model = await extractTypeScript(`${FOLDER}/code/tsconfig.json`);
const read = (): Overview => validateOverview(structuredClone(overviewJson));

async function problemsAfter(change: (overview: Overview) => void): Promise<string[]> {
  const overview = read();
  change(overview);
  return checkOverview(overview, model, FOLDER, true);
}

describe("film", () => {
  const film = makeFilm(read(), false);
  // Intro of 23 s, then 1.5 s of waiting and 1.5 s of zoom. The first feature takes 25 s.
  const [zoomStart, opened, closed, back] = [24.5, 26, 51, 52.5];

  it("has the length of all its parts", () => {
    expect(film.duration).toBe(23 + (25 + 25.5 + 15.5) + 3 * 4.5 + 2.5);
  });

  it("returns the same valid SVG for the same t, in any order", () => {
    const times = Array.from({ length: Math.ceil(film.duration) * 2 }, (_, i) => i / 2);
    const forward = times.map((t) => film.frame(t));
    expect(times.toReversed().map((t) => film.frame(t)).toReversed()).toEqual(forward);
    for (const svg of forward) expect(svg).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("zooms from the overview into the feature and back", () => {
    const [overview, feature] = ["Takes an order", "Charge a customer only once"];
    expect(film.frame(zoomStart)).toContain(overview);
    expect(film.frame(zoomStart)).not.toContain(feature);
    for (const t of [opened, closed]) {
      expect(film.frame(t)).toContain(feature);
      expect(film.frame(t)).not.toContain(overview);
    }
    expect(film.frame(back)).toContain(overview);
    expect(film.frame(back)).not.toContain(feature);
  });

  it("starts and ends each zoom without a jump", () => {
    const scales = (t: number) => [...film.frame(t).matchAll(/scale\(([\d.]+)\)/g)].map((m) => Number(m[1]));
    expect(scales(zoomStart + 0.01)[0]).toBeCloseTo(scales(zoomStart)[0]!, 2);
    expect(scales(opened - 0.01)[0]).toBeCloseTo(scales(opened)[0]!, 2);
  });

  it("marks explained areas from then on", () => {
    const marks = (t: number) => film.frame(t).split('fill="#1a7f4b"').length - 1;
    expect([marks(zoomStart), marks(back + 0.5), marks(film.duration)]).toEqual([0, 1, 3]);
  });

  it("cuts instead of zooming with reduced motion", () => {
    const scalesOf = (svg: string) => new Set([...svg.matchAll(/translate\((\S+) (\S+)\)/g)].map((m) => `${m[1]} ${m[2]}`));
    for (let t = zoomStart; t <= opened; t += 0.1) {
      expect([...scalesOf(film.frame(t, { reducedMotion: true }))]).toEqual(["0 0"]);
    }
  });

  it("marks drafts at every level", () => {
    const draft = makeFilm(read(), true);
    expect(draft.frame(1)).toContain(">Draft: Payment shop");
    expect(draft.frame(opened)).toContain(">Draft: Charge a customer");
  });
});

it("puts elements of the area inside the frame, and all others outside", () => {
  const overview = read();
  const layouts = computeOverviewLayouts(overview);
  const inside = (a: Rect, b: Rect) =>
    a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;
  const apart = (a: Rect, b: Rect) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  for (const [i, scene] of featureScenes(overview).entries()) {
    const { frame, nodes } = layouts.features[i]!;
    for (const { id, note } of scene.elements) {
      const own = scene.frame!.elements.includes(id);
      expect(own ? inside(nodes[id]!, frame!) : apart(nodes[id]!, frame!)).toBe(true);
      expect(note !== undefined).toBe(!own);
    }
  }
});

describe("validateOverview", () => {
  const broken = (change: (overview: Overview) => void) => () => {
    const overview = structuredClone(overviewJson) as Overview;
    change(overview);
    validateOverview(overview);
  };

  it("needs known areas that the intro shows", () => {
    expect(broken((o) => (o.features[0]!.area = "nowhere"))).toThrow(/unknown area "nowhere"/);
    expect(broken((o) => o.intro.shift())).toThrow(/"checkout" is never shown/);
    expect(broken((o) => (o.relations[0]!.to = "nowhere"))).toThrow(/unknown element "nowhere"/);
  });

  it("needs an element of the area in each feature", () => {
    expect(broken((o) => (o.features[0]!.area = "retries"))).toThrow(/no element of its area "retries"/);
  });
});

describe("checkOverview", () => {
  it("accepts the example and lists files that it leaves out", async () => {
    expect(await problemsAfter(() => {})).toEqual([]);
    expect(filesWithoutArea(read(), model)).toEqual(["src/main.ts"]);
  });

  it("reports missing files and files in two areas", async () => {
    expect(await problemsAfter((o) => o.areas[0]!.files.push("src/gone.ts"))).toEqual([
      'Area "checkout": there is no analysed file or folder "src/gone.ts"',
    ]);
    expect(await problemsAfter((o) => o.areas[0]!.files.push("src/json-file.ts"))).toContain(
      '"src/json-file.ts" belongs to several areas: checkout, storage',
    );
  });

  it("reports relations that the code does not have", async () => {
    const problems = await problemsAfter((o) => o.relations.push({ id: "x", from: "storage", to: "payments" }));
    expect(problems).toEqual([expect.stringMatching(/"x": no file of area "storage" uses.*opposite direction/)]);
    expect(await problemsAfter((o) => o.relations.push({ id: "x", from: "storage", to: "payments", reversed: true }))).toEqual([]);
  });

  it("names the feature with a renamed class, and elements without an area", async () => {
    const renamed = await problemsAfter((o) => (o.features[1]!.elements[2]!.ref = "src/retry-worker.ts#OldName"));
    expect(renamed[0]).toMatch(/^Feature "Try again after a timeout": .*OldName" is not in the code.*#RetryWorker/);
    const homeless = await problemsAfter((o) => (o.areas[0]!.files = ["src/main.ts"]));
    expect(homeless).toContainEqual(expect.stringMatching(/"checkout": .* belongs to no area/));
  });

  it("limits the length and the reading times", async () => {
    expect(await problemsAfter((o) => (o.intro[0]!.duration = 220))).toEqual([
      "The video takes 314 s, allowed are at most 300 s",
    ]);
    expect(await problemsAfter((o) => (o.intro[1]!.duration = 7))).toEqual([expect.stringMatching(/visible for 1 s/)]);
  });
});

describe("draftOverview", () => {
  const plan = () => {
    const { title, areas, relations, intro, features } = read();
    const files = ["checkout", "payment-service", "payment-provider", "order-db", "retry-queue", "retry-worker", "json-file"];
    const planned = features.map(({ area, title }) => ({ area, title, topic: "Explain it", files: files.map((f) => `src/${f}.ts`) }));
    return { title, areas, relations, intro, features: planned };
  };
  /** The feature needs a source for every decision, as drafts do. The example has them. */
  const scenes = () => read().features.map(({ area: _, ...scene }) => scene);
  const fake = (answers: unknown[]) => {
    const prompts: string[] = [];
    return { prompts, ask: async (_: string, prompt: string) => (prompts.push(prompt), answers[prompts.length - 1]) };
  };

  it("asks for a plan without code, then for each feature with its files", async () => {
    const { ask, prompts } = fake([plan(), ...scenes()]);
    const overview = await draftOverview(FOLDER, ask);
    expect(prompts).toHaveLength(4);
    expect(prompts[0]).toContain("src/checkout.ts -> src/payment-service.ts");
    expect(prompts[0]).not.toContain("Stored before the charge");
    expect(prompts[1]).toContain("Stored before the charge");
    expect(prompts[1]).not.toContain("DemoProvider");
    expect(overview.features).toEqual(read().features);
    expect(await checkOverview(overview, model, FOLDER, true)).toEqual([]);
  });

  it("repairs the plan and single features", async () => {
    const badPlan = plan();
    badPlan.features[0]!.files.push("src/gone.ts");
    const [first, second, third] = scenes();
    const badScene = structuredClone(second!);
    badScene.elements[1]!.ref = "src/retry-queue.ts#Invented";
    const { ask, prompts } = fake([badPlan, plan(), first, badScene, second, third]);
    await draftOverview(FOLDER, ask);
    expect(prompts).toHaveLength(6);
    expect(prompts[1]).toContain('there is no analysed file "src/gone.ts"');
    expect(prompts[4]).toContain('"src/retry-queue.ts#Invented" is not in the code');
  });

  it("points to npm run draft if there are too few areas", async () => {
    const small = plan();
    small.areas.length = 2;
    const { ask, prompts } = fake([small]);
    await expect(draftOverview(FOLDER, ask)).rejects.toThrow(/npm run draft/);
    expect(prompts).toHaveLength(1);
  });
});

it("keeps overviews and their videos apart from scenes", () => {
  expect(findScenes(FOLDER).map((file) => basename(dirname(file)))).toEqual(["scenes", "overviews"]);
  expect(videoPath(`${FOLDER}/overviews/a.json`)).toMatch(/payment-retry[\\/]overviews[\\/]a\.mp4$/);
  const folder = mkdtempSync(join(tmpdir(), "overview-test-"));
  try {
    expect(basename(dirname(saveDraft(read(), folder)))).toBe("overviews");
  } finally {
    rmSync(folder, { recursive: true });
  }
});
