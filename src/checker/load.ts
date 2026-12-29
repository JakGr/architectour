import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SystemModel } from "../extractor/model.ts";
import { extractTypeScript } from "../extractor/typescript.ts";
import type { Scene } from "../renderer/types.ts";
import { validate } from "../renderer/validate.ts";
import { check } from "./check.ts";
import { checkSources } from "./sources.ts";

export const SCENE_FILE = "scene.json";
/** Written by an LLM and not approved by a person yet. */
export const DRAFT_FILE = "scene.draft.json";

/** All problems of a valid scene. Drafts must also name a source for every decision. */
export function problemsOf(scene: Scene, model: SystemModel, folder: string, isDraft: boolean): string[] {
  return [...check(scene, model), ...checkSources(scene, folder, isDraft)];
}

/**
 * Loads a scene from a folder and checks it against the current code. Throws one error listing all
 * problems.
 */
export function loadChecked(folder: string, isDraft = false): Scene {
  const scene = validate(JSON.parse(readFileSync(join(folder, isDraft ? DRAFT_FILE : SCENE_FILE), "utf8")));
  if (scene.code === undefined) throw new Error('The scene has no "code", so it cannot be checked');

  // Extracted anew every time, so that an outdated model can never confirm a scene.
  const problems = problemsOf(scene, extractTypeScript(join(folder, scene.code)), folder, isDraft);
  if (problems.length > 0) throw new Error(`The scene does not pass the check:\n- ${problems.join("\n- ")}`);
  return scene;
}
