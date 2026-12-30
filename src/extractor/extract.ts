import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import type { Extractor } from "./model.ts";
import { extractPython } from "./python.ts";
import { extractTypeScript } from "./typescript.ts";

const TYPESCRIPT_PROJECT = "tsconfig.json";
const PYTHON_PROJECT = "pyproject.toml";

/** Reads a project in any supported language. The project file decides which one it is. */
export const extract: Extractor = async (projectFile) => {
  const name = basename(projectFile);
  if (name === PYTHON_PROJECT) return extractPython(projectFile);
  if (name.endsWith(".json")) return extractTypeScript(projectFile);
  throw new Error(`Unknown project file: ${projectFile}. Supported are ${TYPESCRIPT_PROJECT} and ${PYTHON_PROJECT}`);
};

/** Name of the project file in a folder with code. */
export function findProjectFile(folder: string): string {
  const found = [TYPESCRIPT_PROJECT, PYTHON_PROJECT].filter((name) => existsSync(join(folder, name)));
  if (found.length === 0) throw new Error(`There is no ${TYPESCRIPT_PROJECT} or ${PYTHON_PROJECT} in ${folder}`);
  if (found.length > 1) throw new Error(`${folder} contains ${found.join(" and ")}. Only one language per project is supported`);
  return found[0]!;
}
