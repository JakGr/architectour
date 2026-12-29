import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extractTypeScript } from "../extractor/typescript.ts";
import type { Layout, Scene } from "../renderer/types.ts";
import { validate } from "../renderer/validate.ts";
import { check } from "./check.ts";

/**
 * Loads scene.json and layout.json from a folder and checks them against the current code. Throws
 * one error listing all problems.
 */
export function loadChecked(folder: string): { scene: Scene; layout: Layout } {
  const readJson = (name: string): unknown => JSON.parse(readFileSync(join(folder, name), "utf8"));
  const { scene, layout } = validate(readJson("scene.json"), readJson("layout.json"));
  if (scene.code === undefined) throw new Error('The scene has no "code", so it cannot be checked');

  // Extracted anew every time, so that an outdated model can never confirm a scene.
  const problems = check(scene, extractTypeScript(join(folder, scene.code)));
  if (problems.length > 0) throw new Error(`The scene does not pass the check:\n- ${problems.join("\n- ")}`);
  return { scene, layout };
}
