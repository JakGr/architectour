import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { DRAFT_ENDING, OVERVIEWS, problemsOf, SCENES } from "../checker/load.ts";
import { extract, findProjectFile } from "../extractor/extract.ts";
import { listFiles } from "../extractor/files.ts";
import type { SystemModel } from "../extractor/model.ts";
import { computeLayout } from "../layout/layout.ts";
import type { Overview, Scene } from "../renderer/types.ts";
import { isOverview, validate } from "../renderer/validate.ts";
import type { Ask } from "./claude.ts";
import { draftPrompt, repairPrompt, SYSTEM_PROMPT, type SourceText } from "./prompt.ts";
import { DRAFT_SCHEMA } from "./schema.ts";

/** Folder of the explained code and its project file, inside the example folder. */
export const CODE = "code";
const MAX_ATTEMPTS = 3;
/** About 100,000 tokens. Larger projects need a selection of files first. */
export const MAX_CHARACTERS = 400_000;

/** Lets an LLM write a scene and returns it once it passes all automatic checks. */
export async function draftScene(
  folder: string,
  topic: string | undefined,
  ask: Ask,
  report: (message: string) => void = () => {},
): Promise<Scene> {
  const code = `${CODE}/${findProjectFile(join(folder, CODE))}`;
  const model = await extract(join(folder, code));
  const files = readSources(folder, model);
  const characters = files.reduce((sum, { content }) => sum + content.length, 0);
  if (characters > MAX_CHARACTERS) {
    throw new Error(`The code has ${characters} characters, the limit is ${MAX_CHARACTERS}. Use a smaller project`);
  }

  const complete = (answer: unknown) => ({ formatVersion: "0.1", code, ...(answer as object) });
  const answer = await askUntilValid(
    { what: "scene", system: SYSTEM_PROMPT, prompt: draftPrompt(topic, model, files), schema: DRAFT_SCHEMA },
    (draft) => problemsOfDraft(complete(draft), model, folder),
    ask,
    report,
  );
  return complete(answer) as Scene;
}

/** Returns the first answer without problems. The LLM gets the problems of the others back. */
export async function askUntilValid(
  { what, system, prompt: original, schema }: { what: string; system: string; prompt: string; schema: object },
  problemsIn: (answer: unknown) => Promise<string[]>,
  ask: Ask,
  report: (message: string) => void,
): Promise<unknown> {
  let prompt = original;
  let problems: string[] = [];
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    report(`Attempt ${attempt} of ${MAX_ATTEMPTS}: waiting for Claude`);
    const answer = await ask(system, prompt, schema);
    problems = await problemsIn(answer);
    if (problems.length === 0) return answer;
    report(`The check found problems:\n- ${problems.join("\n- ")}`);
    prompt = repairPrompt(original, answer, problems);
  }
  throw new Error(`No valid ${what} after ${MAX_ATTEMPTS} attempts. Last problems:\n- ${problems.join("\n- ")}`);
}

/** Saves a draft under a name made from its title. Never overwrites another file. */
export function saveDraft(scene: Scene | Overview, folder: string): string {
  const scenes = join(folder, isOverview(scene) ? OVERVIEWS : SCENES);
  mkdirSync(scenes, { recursive: true });
  const slug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "scene";
  const isTaken = (name: string) => [".json", DRAFT_ENDING].some((ending) => existsSync(join(scenes, name + ending)));
  let name = slug;
  for (let i = 2; isTaken(name); i++) name = `${slug}-${i}`;
  const file = join(scenes, name + DRAFT_ENDING);
  writeFileSync(file, `${JSON.stringify(scene, null, 2)}\n`);
  return file;
}

async function problemsOfDraft(draft: unknown, model: SystemModel, folder: string): Promise<string[]> {
  try {
    const scene = validate(draft);
    const problems = await problemsOf(scene, model, folder, true);
    // Throws if the scene does not fit on the canvas.
    if (problems.length === 0) computeLayout(scene);
    return problems;
  } catch (error) {
    return [(error as Error).message];
  }
}

/** The analysed files and the Markdown files next to them. */
function readSources(folder: string, model: SystemModel): SourceText[] {
  const code = model.nodes.filter((node) => node.kind === "file").map((node) => node.file);
  return [...readTexts(folder, code), ...readDocs(folder)];
}

export function readDocs(folder: string): SourceText[] {
  return readTexts(folder, listFiles(join(folder, CODE), ".md"));
}

/** Reads files whose names are relative to the folder with the code. */
export function readTexts(folder: string, names: string[]): SourceText[] {
  return names.map((name) => {
    const path = join(folder, CODE, name);
    return { file: relative(folder, path).replaceAll("\\", "/"), content: readFileSync(path, "utf8") };
  });
}
