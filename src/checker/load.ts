import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { extract } from "../extractor/extract.ts";
import type { SystemModel } from "../extractor/model.ts";
import type { Scene } from "../renderer/types.ts";
import { validate } from "../renderer/validate.ts";
import { check } from "./check.ts";
import { checkSources } from "./sources.ts";

/** An example folder contains the code and one file per topic in this folder. */
export const SCENES = "scenes";
/** Written by an LLM and not approved by a person yet. */
export const DRAFT_ENDING = ".draft.json";

export function isDraft(file: string): boolean {
  return file.endsWith(DRAFT_ENDING);
}

/** Turns a scene file into itself, and an example folder into all its scenes without the drafts. */
export function findScenes(path: string): string[] {
  const full = resolve(path);
  if (!existsSync(full)) throw new Error(`Not found: ${full}`);
  if (statSync(full).isFile()) return [full];
  const folder = join(full, SCENES);
  const names = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".json") && !isDraft(name)) : [];
  if (names.length === 0) throw new Error(`There are no scenes in ${folder}`);
  return names.sort().map((name) => join(folder, name));
}

/** Path of the video for a scene, for example out/p-queue/priorities.mp4. */
export function videoPath(sceneFile: string): string {
  return resolve("out", basename(exampleFolder(sceneFile)), `${basename(sceneFile, ".json")}.mp4`);
}

/** Paths inside a scene are relative to this folder. */
function exampleFolder(sceneFile: string): string {
  return dirname(dirname(resolve(sceneFile)));
}

/** All problems of a valid scene. Drafts must also name a source for every decision. */
export async function problemsOf(scene: Scene, model: SystemModel, folder: string, draft: boolean): Promise<string[]> {
  return [...check(scene, model), ...(await checkSources(scene, folder, draft))];
}

/** Loads a scene and checks it against the current code. Throws one error listing all problems. */
export async function loadChecked(sceneFile: string): Promise<Scene> {
  const scene = validate(JSON.parse(readFileSync(sceneFile, "utf8")));
  if (scene.code === undefined) throw new Error(`${sceneFile} has no "code", so it cannot be checked`);

  // Extracted anew every time, so that an outdated model can never confirm a scene.
  const folder = exampleFolder(sceneFile);
  const model = await extract(join(folder, scene.code));
  const problems = await problemsOf(scene, model, folder, isDraft(sceneFile));
  if (problems.length > 0) throw new Error(`${sceneFile} does not pass the check:\n- ${problems.join("\n- ")}`);
  return scene;
}
