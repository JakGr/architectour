import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { makeFilm } from "../film.ts";
import type { Overview, Scene } from "../renderer/types.ts";
import { encodeMp4 } from "./encode.ts";
import { renderPngs } from "./frames.ts";

const FPS = 30;
const SIZE = { width: 1920, height: 1080 };

/** Writes a checked scene or overview as an MP4 and reports the progress on the console. Drafts say so in the title. */
export async function exportVideo(content: Scene | Overview, output: string, isDraft: boolean): Promise<void> {
  const film = makeFilm(content, isDraft);
  const frameCount = Math.round(film.duration * FPS);
  const svgs = Array.from({ length: frameCount }, (_, i) => film.frame(i / FPS));

  const started = performance.now();
  const frames = await renderPngs(svgs, SIZE, (done, total) => {
    if (done % 100 === 0 || done === total) console.log(`Rendered ${done} of ${total} different frames`);
  });
  mkdirSync(dirname(output), { recursive: true });
  await encodeMp4(frames, FPS, output);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  console.log(`${output}\n${frameCount} frames, ${frameCount / FPS} s of video, exported in ${seconds} s`);
}
