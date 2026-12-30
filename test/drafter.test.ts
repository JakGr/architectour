import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkSources } from "../src/checker/sources.ts";
import { parseAnswer } from "../src/drafter/claude.ts";
import { draftScene, saveDraft } from "../src/drafter/draft.ts";
import type { DecisionAction, Scene } from "../src/renderer/types.ts";

const FOLDER = "examples/p-queue";
const readScene = (): Scene => JSON.parse(readFileSync(`${FOLDER}/scenes/priorities.json`, "utf8"));
const firstDecision = (scene: Scene) =>
  scene.scenes.flatMap((s) => s.actions).find((a): a is DecisionAction => a.type === "decision")!;

/** Stands in for Claude: returns the given answers and records the prompts. */
function fakeAsk(answers: unknown[]) {
  const prompts: string[] = [];
  const ask = async (_: string, prompt: string) => {
    prompts.push(prompt);
    return answers[prompts.length - 1];
  };
  return { ask, prompts };
}

describe("draftScene", () => {
  it("accepts a good answer and gives the model and the code to the LLM", async () => {
    const { ask, prompts } = fakeAsk([readScene()]);
    expect(await draftScene(FOLDER, "Priorities", ask)).toEqual(readScene());
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Topic: Priorities");
    expect(prompts[0]).toContain("source/index.ts#PQueue.#add -> source/queue.ts#Queue.enqueue (calls)");
    expect(prompts[0]).toContain('<file path="code/source/priority-queue.ts">');
  });

  it("returns problems to the LLM and accepts the repaired scene", async () => {
    const broken = readScene();
    broken.elements[1]!.ref = "source/index.ts#Invented";
    delete firstDecision(broken).source;
    const { ask, prompts } = fakeAsk([broken, readScene()]);
    await draftScene(FOLDER, undefined, ask);
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain('"source/index.ts#Invented" is not in the code');
    expect(prompts[1]).toContain('has no "source"');
    expect(prompts[1]).toContain("<previous_draft>");
  });

  it("gives up after three attempts", async () => {
    const broken = { ...readScene(), scenes: [] };
    const { ask, prompts } = fakeAsk([broken, broken, broken]);
    await expect(draftScene(FOLDER, undefined, ask)).rejects.toThrow(/No valid scene after 3 attempts[\s\S]*takes 0 s/);
    expect(prompts).toHaveLength(3);
  });
});

it("saves drafts under the title and never overwrites a scene or draft", () => {
  const folder = mkdtempSync(join(tmpdir(), "draft-test-"));
  try {
    mkdirSync(join(folder, "scenes"));
    writeFileSync(join(folder, "scenes", "how-it-works.json"), "approved");
    const scene = { ...readScene(), title: "How it works?" };
    const files = [saveDraft(scene, folder), saveDraft(scene, folder)];
    expect(files.map((file) => basename(file))).toEqual(["how-it-works-2.draft.json", "how-it-works-3.draft.json"]);
    expect(JSON.parse(readFileSync(files[0]!, "utf8"))).toEqual(scene);
    expect(readFileSync(join(folder, "scenes", "how-it-works.json"), "utf8")).toBe("approved");
  } finally {
    rmSync(folder, { recursive: true });
  }
});

describe("checkSources", () => {
  const problemsWith = (source: DecisionAction["source"], required = true) => {
    const scene = readScene();
    firstDecision(scene).source = source!;
    return checkSources(scene, FOLDER, required);
  };
  const file = "code/source/index.ts";

  it("accepts quotes from comments, also across lines", async () => {
    expect(await checkSources(readScene(), FOLDER, true)).toEqual([]);
    const lines = "We can clear the interval (\"pause\") Because we can redo it later";
    expect(await problemsWith({ file, quote: lines })).toEqual([]);
  });

  it("rejects invented quotes, code, short quotes and files outside the folder", async () => {
    expect((await problemsWith({ file, quote: "This makes the whole queue much faster." }))[0]).toMatch(/not in a comment/);
    expect((await problemsWith({ file, quote: "const now = Date.now(); const canInitializeInterval = 1" }))[0]).toMatch(/not in a comment/);
    expect((await problemsWith({ file, quote: "Emitting first" }))[0]).toMatch(/at least 5 words/);
    expect((await problemsWith({ file: "../../README.md", quote: "a b c d e" }))[0]).toMatch(/no file/);
  });

  it("requires a source only for drafts", async () => {
    expect(await problemsWith(undefined)).toHaveLength(1);
    expect(await problemsWith(undefined, false)).toEqual([]);
  });
});

describe("parseAnswer", () => {
  it("returns the scene and reports errors of the CLI", () => {
    expect(parseAnswer('{"structured_output":{"title":"x"}}')).toEqual({ title: "x" });
    expect(() => parseAnswer('{"is_error":true,"result":"Not logged in"}')).toThrow("Not logged in");
    expect(() => parseAnswer("oops")).toThrow("oops");
    expect(() => parseAnswer("")).toThrow("no output");
  });
});
