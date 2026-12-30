import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** Paths of the project's own files, relative to `root` and sorted. Skips hidden folders and installed packages. */
export function listFiles(root: string, ending: string): string[] {
  const visit = (folder: string): string[] =>
    readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return isForeign(join(root, path), entry.name) ? [] : visit(path);
      return entry.isFile() && entry.name.endsWith(ending) ? [path] : [];
    });
  return visit("").sort();
}

function isForeign(path: string, name: string): boolean {
  // Every virtual environment of Python contains a pyvenv.cfg, whatever its folder is called.
  return name.startsWith(".") || name === "node_modules" || name === "__pycache__" || existsSync(join(path, "pyvenv.cfg"));
}
