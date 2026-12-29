import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extractTypeScript } from "../extractor/typescript.ts";
import type { Scene } from "../renderer/types.ts";
import { validate } from "../renderer/validate.ts";
import { check } from "./check.ts";

/**
 * Loads scene.json from a folder and checks it against the current code. Throws one error listing
 * all problems.
 */
export function loadChecked(folder: string): Scene {
  const scene = validate(JSON.parse(readFileSync(join(folder, "scene.json"), "utf8")));
  if (scene.code === undefined) throw new Error('The scene has no "code", so it cannot be checked');

  // Extracted anew every time, so that an outdated model can never confirm a scene.
  const problems = check(scene, extractTypeScript(join(folder, scene.code)));
  if (problems.length > 0) throw new Error(`The scene does not pass the check:\n- ${problems.join("\n- ")}`);
  return scene;
}
