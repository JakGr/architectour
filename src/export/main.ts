// Exports an example folder with a scene.json as an MP4. Stops if the scene does not match the code.
// Usage: npm run export -- [folder] [output.mp4]
import { mkdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { loadChecked } from "../checker/load.ts";
import { computeLayout } from "../layout/layout.ts";
import { render } from "../renderer/render.ts";
import { totalDuration } from "../renderer/timeline.ts";
import { encodeMp4 } from "./encode.ts";
import { renderPngs } from "./frames.ts";

const FPS = 30;
const SIZE = { width: 1920, height: 1080 };

const folder = resolve(process.argv[2] ?? "examples/payment-retry");
const output = resolve(process.argv[3] ?? join("out", `${basename(folder)}.mp4`));

try {
  const scene = loadChecked(folder);
  const layout = computeLayout(scene);
  const frameCount = Math.round(totalDuration(scene) * FPS);
  const svgs = Array.from({ length: frameCount }, (_, i) => render(scene, layout, i / FPS));

  const started = performance.now();
  const frames = await renderPngs(svgs, SIZE, (done, total) => {
    if (done % 100 === 0 || done === total) console.log(`Rendered ${done} of ${total} different frames`);
  });
  mkdirSync(dirname(output), { recursive: true });
  await encodeMp4(frames, FPS, output);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`${output}\n${frameCount} frames, ${frameCount / FPS} s of video, exported in ${seconds} s`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
