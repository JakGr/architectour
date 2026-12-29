import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { DRAFT_ENDING, problemsOf, SCENES } from "../checker/load.ts";
import type { SystemModel } from "../extractor/model.ts";
import { extractTypeScript } from "../extractor/typescript.ts";
import { computeLayout } from "../layout/layout.ts";
import type { Scene } from "../renderer/types.ts";
import { validate } from "../renderer/validate.ts";
import type { Ask } from "./claude.ts";
import { draftPrompt, repairPrompt, SYSTEM_PROMPT, type SourceText } from "./prompt.ts";

/** Project file of the explained code, relative to the example folder. */
const CODE = "code/tsconfig.json";
const MAX_ATTEMPTS = 3;
/** About 100,000 tokens. Larger projects need a selection of files first. */
const MAX_CHARACTERS = 400_000;

/** Lets an LLM write a scene and returns it once it passes all automatic checks. */
export async function draftScene(
  folder: string,
  topic: string | undefined,
  ask: Ask,
  report: (message: string) => void = () => {},
): Promise<Scene> {
  const model = extractTypeScript(join(folder, CODE));
  const files = readSources(folder, model);
  const characters = files.reduce((sum, { content }) => sum + content.length, 0);
  if (characters > MAX_CHARACTERS) {
    throw new Error(`The code has ${characters} characters, the limit is ${MAX_CHARACTERS}. Use a smaller project`);
  }

  const original = draftPrompt(topic, model, files);
  let prompt = original;
  let problems: string[] = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    report(`Attempt ${attempt} of ${MAX_ATTEMPTS}: waiting for Claude`);
    const answer = await ask(SYSTEM_PROMPT, prompt);
    const draft = { formatVersion: "0.1", code: CODE, ...(answer as object) };
    problems = problemsOfDraft(draft, model, folder);
    if (problems.length === 0) return draft as Scene;
    report(`The check found problems:\n- ${problems.join("\n- ")}`);
    prompt = repairPrompt(original, answer, problems);
  }
  throw new Error(`No valid scene after ${MAX_ATTEMPTS} attempts. Last problems:\n- ${problems.join("\n- ")}`);
}

/** Saves a draft under a name made from its title. Never overwrites another scene or draft. */
export function saveDraft(scene: Scene, folder: string): string {
  const scenes = join(folder, SCENES);
  mkdirSync(scenes, { recursive: true });
  const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "scene";
  const isTaken = (name: string) => [".json", DRAFT_ENDING].some((ending) => existsSync(join(scenes, name + ending)));
  let name = slug;
  for (let i = 2; isTaken(name); i++) name = `${slug}-${i}`;
  const file = join(scenes, name + DRAFT_ENDING);
  writeFileSync(file, `${JSON.stringify(scene, null, 2)}\n`);
  return file;
}

function problemsOfDraft(draft: unknown, model: SystemModel, folder: string): string[] {
  try {
    const scene = validate(draft);
    const problems = problemsOf(scene, model, folder, true);
    // Throws if the scene does not fit on the canvas.
    if (problems.length === 0) computeLayout(scene);
    return problems;
  } catch (error) {
    return [(error as Error).message];
  }
}

/** The analysed files and the Markdown files next to them. */
function readSources(folder: string, model: SystemModel): SourceText[] {
  const root = dirname(join(folder, CODE));
  const code = model.nodes.filter((node) => node.kind === "file").map((node) => join(root, node.file));
  const docs = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".md") && !name.split(/[\\/]/).includes("node_modules"))
    .sort()
    .map((name) => join(root, name));
  return [...code, ...docs].map((path) => ({
    file: relative(folder, path).replaceAll("\\", "/"),
    content: readFileSync(path, "utf8"),
  }));
}
