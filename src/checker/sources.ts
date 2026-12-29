import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import type { Scene } from "../renderer/types.ts";

/** Shorter quotes would match by accident. */
const MIN_QUOTE_WORDS = 5;

/**
 * Checks that the quote behind each decision exists word for word in a comment or a Markdown file.
 * This proves that a person wrote it, not that the decision sums it up correctly.
 */
export function checkSources(scene: Scene, folder: string, required: boolean): string[] {
  return scene.scenes.flatMap((step) =>
    step.actions.flatMap((action) => {
      if (action.type !== "decision") return [];
      const name = `Scene "${step.id}", decision at ${action.at}`;
      const { source } = action;
      if (!source) return required ? [`${name} has no "source"`] : [];

      const path = join(folder, source.file);
      const inside = relative(folder, path);
      if (inside.startsWith("..") || isAbsolute(inside) || !existsSync(path)) {
        return [`${name}: there is no file "${source.file}"`];
      }
      const quote = normalize(source.quote);
      if (quote.split(" ").length < MIN_QUOTE_WORDS) {
        return [`${name}: the quote needs at least ${MIN_QUOTE_WORDS} words`];
      }
      const content = readFileSync(path, "utf8");
      const written = normalize(path.endsWith(".md") ? content : commentsOf(content));
      return written.includes(quote) ? [] : [`${name}: the quote is not in a comment of "${source.file}"`];
    }),
  );
}

function commentsOf(code: string): string {
  return (code.match(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g) ?? []).join("\n");
}

/** Ignores line breaks and the characters that mark comments. */
function normalize(text: string): string {
  return text.replace(/\/\*+|\*+\/|\/\/+|^\s*\*/gm, " ").replace(/\s+/g, " ").trim();
}
