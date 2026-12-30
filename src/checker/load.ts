import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { extract } from "../extractor/extract.ts";
import type { SystemModel } from "../extractor/model.ts";
import type { Overview, Scene } from "../renderer/types.ts";
import { isOverview, validate, validateOverview } from "../renderer/validate.ts";
import { check } from "./check.ts";
import { checkOverview } from "./overview.ts";
import { checkSources } from "./sources.ts";

/** An example folder contains the code and one file per topic in this folder. */
export const SCENES = "scenes";
/** The same for videos about the whole codebase. */
export const OVERVIEWS = "overviews";
/** Written by an LLM and not approved by a person yet. */
export const DRAFT_ENDING = ".draft.json";

export function isDraft(file: string): boolean {
  return file.endsWith(DRAFT_ENDING);
}

/** Turns a file into itself, and an example folder into all its scenes and overviews without the drafts. */
export function findScenes(path: string): string[] {
  const full = resolve(path);
  if (!existsSync(full)) throw new Error(`Not found: ${full}`);
  if (statSync(full).isFile()) return [full];
  const files = [SCENES, OVERVIEWS].flatMap((kind) => {
    const folder = join(full, kind);
    const names = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".json") && !isDraft(name)) : [];
    return names.sort().map((name) => join(folder, name));
  });
  if (files.length === 0) throw new Error(`There are no scenes or overviews in ${full}`);
  return files;
}

/** Path of the video, for example out/p-queue/priorities.mp4 or out/p-queue/overviews/p-queue.mp4. */
export function videoPath(sceneFile: string): string {
  // A scene and an overview may have the same name.
  const kind = basename(dirname(resolve(sceneFile))) === OVERVIEWS ? OVERVIEWS : "";
  return resolve("out", basename(exampleFolder(sceneFile)), kind, `${basename(sceneFile, ".json")}.mp4`);
}

/** Paths inside a scene are relative to this folder. */
function exampleFolder(sceneFile: string): string {
  return dirname(dirname(resolve(sceneFile)));
}

/** All problems of valid content. Drafts must also name a source for every decision. */
export async function problemsOf(
  scene: Scene | Overview,
  model: SystemModel,
  folder: string,
  draft: boolean,
): Promise<string[]> {
  if (isOverview(scene)) return checkOverview(scene, model, folder, draft);
  return [...check(scene, model), ...(await checkSources(scene, folder, draft))];
}

export interface Checked {
  content: Scene | Overview;
  model: SystemModel;
}

/** Loads a scene or overview and checks it against the current code. Throws one error listing all problems. */
export async function loadChecked(sceneFile: string): Promise<Checked> {
  const parsed = JSON.parse(readFileSync(sceneFile, "utf8"));
  const scene = isOverview(parsed) ? validateOverview(parsed) : validate(parsed);
  if (scene.code === undefined) throw new Error(`${sceneFile} has no "code", so it cannot be checked`);

  // Extracted anew every time, so that an outdated model can never confirm a scene.
  const folder = exampleFolder(sceneFile);
  const model = await extract(join(folder, scene.code));
  const problems = await problemsOf(scene, model, folder, isDraft(sceneFile));
  if (problems.length > 0) throw new Error(`${sceneFile} does not pass the check:\n- ${problems.join("\n- ")}`);
  return { content: scene, model };
}
