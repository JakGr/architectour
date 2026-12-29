// Exports an example folder (scene.json and layout.json) as an MP4.
// Usage: npm run export -- [folder] [output.mp4]
import { mkdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { render } from "../renderer/render.ts";
import { totalDuration } from "../renderer/timeline.ts";
import { validate } from "../renderer/validate.ts";
import { encodeMp4 } from "./encode.ts";
import { renderPngs } from "./frames.ts";

const FPS = 30;

const folder = resolve(process.argv[2] ?? "examples/payment-retry");
const output = resolve(process.argv[3] ?? join("out", `${basename(folder)}.mp4`));
const readJson = (name: string): unknown => JSON.parse(readFileSync(join(folder, name), "utf8"));

try {
  const { scene, layout } = validate(readJson("scene.json"), readJson("layout.json"));
  const frameCount = Math.round(totalDuration(scene) * FPS);
  const svgs = Array.from({ length: frameCount }, (_, i) => render(scene, layout, i / FPS));

  const started = performance.now();
  const frames = await renderPngs(svgs, layout, (done, total) => {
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
