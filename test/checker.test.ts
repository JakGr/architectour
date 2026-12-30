import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import sceneJson from "../examples/payment-retry/scenes/payment-retry.json";
import { check } from "../src/checker/check.ts";
import { findScenes, loadChecked } from "../src/checker/load.ts";
import { extractTypeScript } from "../src/extractor/typescript.ts";
import type { Scene } from "../src/renderer/types.ts";
import { validate } from "../src/renderer/validate.ts";

const EXAMPLE = "examples/payment-retry";
const model = await extractTypeScript(`${EXAMPLE}/code/tsconfig.json`);

/** Problems of the payment retry scene after a change. */
function problemsAfter(change: (scene: Scene) => void): string[] {
  const scene = validate(structuredClone(sceneJson));
  change(scene);
  return check(scene, model);
}
const element = (scene: Scene, id: string) => scene.elements.find((e) => e.id === id)!;
const relation = (scene: Scene, id: string) => scene.relations.find((r) => r.id === id)!;

it.each(["payment-retry", "p-queue"])("accepts all scenes of %s", async (name) => {
  for (const file of findScenes(join("examples", name))) await expect(loadChecked(file)).resolves.toBeDefined();
});

it("finds all scenes of a folder without the drafts, or a single file", () => {
  const folder = mkdtempSync(join(tmpdir(), "scenes-test-"));
  try {
    expect(() => findScenes(folder)).toThrow(/There are no scenes/);
    mkdirSync(join(folder, "scenes"));
    for (const name of ["b.json", "a.json", "c.draft.json", "notes.txt"]) writeFileSync(join(folder, "scenes", name), "");
    expect(findScenes(folder).map((file) => basename(file))).toEqual(["a.json", "b.json"]);
    const draft = join(folder, "scenes", "c.draft.json");
    expect(findScenes(draft)).toEqual([draft]);
    expect(() => findScenes(join(folder, "missing"))).toThrow(/Not found/);
  } finally {
    rmSync(folder, { recursive: true });
  }
});

it("fails with a clear message after a class was renamed in the code", async () => {
  const folder = mkdtempSync(join(tmpdir(), "checker-test-"));
  try {
    for (const name of ["scenes", "code/src"]) {
      cpSync(join(EXAMPLE, name), join(folder, name), { recursive: true });
    }
    const options = { module: "ESNext", moduleResolution: "bundler", allowImportingTsExtensions: true, noEmit: true };
    writeFileSync(join(folder, "code/tsconfig.json"), JSON.stringify({ compilerOptions: options, include: ["src"] }));
    const scene = join(folder, "scenes/payment-retry.json");
    await expect(loadChecked(scene)).resolves.toBeDefined();

    for (const name of readdirSync(join(folder, "code/src"))) {
      const file = join(folder, "code/src", name);
      writeFileSync(file, readFileSync(file, "utf8").replaceAll("RetryWorker", "RetryRunner"));
    }
    await expect(loadChecked(scene)).rejects.toThrow(
      'Element "worker": "src/retry-worker.ts#RetryWorker" is not in the code; ' +
        "the file contains src/retry-worker.ts#RetryRunner",
    );
  } finally {
    rmSync(folder, { recursive: true });
  }
});

describe("elements", () => {
  it("need a reference unless they are external", () => {
    expect(problemsAfter((s) => delete element(s, "queue").ref)).toEqual([
      expect.stringContaining('Element "queue" has no "ref"'),
    ]);
    const withoutCode = problemsAfter((s) => {
      delete element(s, "provider").ref;
      delete relation(s, "payment-provider").ref;
    });
    expect(withoutCode).toEqual([]);
  });

  it("are checked even if they are external", () => {
    const problems = problemsAfter((s) => (element(s, "provider").ref = "src/gone.ts#Provider"));
    expect(problems).toEqual(['Element "provider": "src/gone.ts#Provider" is not in the code; there is no file "src/gone.ts"']);
  });
});

describe("relations", () => {
  it("need a reference between elements with code", () => {
    expect(problemsAfter((s) => delete relation(s, "payment-queue").ref)).toEqual([
      'Relation "payment-queue" has no "ref" to the code',
    ]);
  });

  it("need a matching relation in the code", () => {
    const problems = problemsAfter((s) => (relation(s, "payment-queue").ref!.to = "src/retry-queue.ts#RetryQueue.peek"));
    expect(problems).toEqual([expect.stringMatching(/"payment-queue": the code has no "calls" from .*\.pay" to .*\.peek"$/)]);
  });

  it("must say so if the code points the other way", () => {
    const wrongElements = problemsAfter((s) => delete relation(s, "queue-worker").reversed);
    expect(wrongElements).toHaveLength(2);
    expect(wrongElements[0]).toContain('is not part of element "queue"');

    const swapped = problemsAfter((s) => {
      const r = relation(s, "queue-worker");
      delete r.reversed;
      r.ref = { from: r.ref!.to, to: r.ref!.from };
    });
    expect(swapped).toEqual([expect.stringContaining("The code has the opposite direction")]);
  });

  it("must belong to the two elements they connect", () => {
    const problems = problemsAfter((s) => (relation(s, "worker-payment").ref = relation(s, "checkout-payment").ref!));
    expect(problems).toEqual([expect.stringContaining('is not part of element "worker"')]);
  });
});

describe("timing", () => {
  it("reports texts that are too short on screen", () => {
    const problems = problemsAfter((s) => {
      const action = s.scenes[1]!.actions.find((a) => a.type === "text")!;
      if (action.type === "text") action.text = "one two three four five six seven eight nine";
    });
    expect(problems).toEqual(['Scene "flow", text at 0: visible for 3.5 s, reading takes about 4 s']);
  });

  it("reports videos outside 30 to 60 seconds", () => {
    expect(problemsAfter((s) => (s.scenes[4]!.duration = 23.5))).toEqual([
      "The video takes 60.5 s, allowed are 30 to 60 s",
    ]);
    expect(problemsAfter((s) => s.scenes.splice(2))).toEqual(["The video takes 18 s, allowed are 30 to 60 s"]);
  });
});
