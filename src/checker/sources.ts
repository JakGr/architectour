import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { commentsOfPython } from "../extractor/python-syntax.ts";
import type { Scene } from "../renderer/types.ts";

/** Shorter quotes would match by accident. */
const MIN_QUOTE_WORDS = 5;

/**
 * Checks that the quote behind each decision exists word for word in a comment, a Python
 * docstring or a Markdown file.
 * This proves that a person wrote it, not that the decision sums it up correctly.
 */
export async function checkSources(scene: Pick<Scene, "scenes">, folder: string, required: boolean): Promise<string[]> {
  const problems = scene.scenes.flatMap((step) =>
    step.actions.map(async (action): Promise<string[]> => {
      if (action.type !== "decision") return [];
      const name = `Scene "${step.id}", decision at ${action.at}`;
      const { source } = action;
      if (!source) return required ? [`${name} has no "source"`] : [];

      const path = join(folder, source.file);
      const inside = relative(folder, path);
      if (inside.startsWith("..") || isAbsolute(inside) || !existsSync(path)) {
        return [`${name}: there is no file "${source.file}"`];
      }
      const quote = normalize(source.quote, path);
      if (quote.split(" ").length < MIN_QUOTE_WORDS) {
        return [`${name}: the quote needs at least ${MIN_QUOTE_WORDS} words`];
      }
      const content = readFileSync(path, "utf8");
      const written = normalize(await explanationsIn(content, path), path);
      return written.includes(quote) ? [] : [`${name}: the quote is not in a comment of "${source.file}"`];
    }),
  );
  return (await Promise.all(problems)).flat();
}

/** The parts of a file that a person wrote as an explanation. */
async function explanationsIn(content: string, path: string): Promise<string> {
  if (path.endsWith(".md")) return content;
  if (path.endsWith(".py")) return commentsOfPython(content);
  return (content.match(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g) ?? []).join("\n");
}

/** Ignores line breaks and the characters that mark comments. */
function normalize(text: string, path: string): string {
  if (path.endsWith(".py")) return text.replace(/#+|\s+/g, " ").replace(/ +/g, " ").trim();
  return text.replace(/\/\*+|\*+\/|\/\/+|^\s*\*/gm, " ").replace(/\s+/g, " ").trim();
}
