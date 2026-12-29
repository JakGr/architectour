import { FONT_WIDTHS } from "./font-metrics.ts";

export type FontWeight = 400 | 700;

/** Width of a character missing from the table; wide on purpose, so text never overflows. */
const FALLBACK_WIDTH = 1;

/** Text width in canvas units. Kerning is ignored. */
export function measure(text: string, size: number, weight: FontWeight): number {
  let width = 0;
  for (const char of text) width += FONT_WIDTHS[weight][char] ?? FALLBACK_WIDTH;
  return width * size;
}

/** Greedy line breaking at spaces. A single word wider than `maxWidth` gets its own line. */
export function wrap(text: string, maxWidth: number, size: number, weight: FontWeight): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && measure(candidate, size, weight) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
