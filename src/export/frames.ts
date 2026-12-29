import { readFileSync } from "node:fs";
import { chromium, type Page } from "playwright-core";

/** Pages that take screenshots at the same time. More pages gain little and cost memory. */
const PARALLEL_PAGES = 4;

function fontFace(weight: number): string {
  const file = new URL(
    `../../node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff2`,
    import.meta.url,
  );
  const data = readFileSync(file).toString("base64");
  return `@font-face { font-family: Inter; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}); }`;
}

async function preparePage(page: Page): Promise<void> {
  await page.setContent(
    `<style>${fontFace(400)}${fontFace(700)} body { margin: 0 } svg { display: block; width: 100vw }</style><div id="stage"></div>`,
  );
  const loaded = await page.evaluate(async () => {
    const fonts = await Promise.all([document.fonts.load("400 32px Inter"), document.fonts.load("700 32px Inter")]);
    return fonts.every((matches) => matches.length > 0);
  });
  if (!loaded) throw new Error("The Inter font could not be loaded");
}

/**
 * Turns SVG strings into PNGs with the installed Edge, without a web server. The result has the same
 * order as the input. Identical SVGs are rendered once.
 */
export async function renderPngs(
  svgs: string[],
  size: { width: number; height: number },
  onProgress: (done: number, total: number) => void = () => {},
): Promise<Buffer[]> {
  const unique = [...new Set(svgs)];
  const pngs = new Map<string, Buffer>();
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
    let next = 0;
    const work = async (): Promise<void> => {
      const page = await context.newPage();
      await preparePage(page);
      while (next < unique.length) {
        const svg = unique[next++]!;
        await page.evaluate((markup) => {
          document.querySelector("#stage")!.innerHTML = markup;
        }, svg);
        pngs.set(svg, await page.screenshot({ type: "png" }));
        onProgress(pngs.size, unique.length);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_PAGES }, work));
  } finally {
    await browser.close();
  }
  return svgs.map((svg) => pngs.get(svg)!);
}
