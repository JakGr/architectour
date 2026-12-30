// Exports scenes and overviews as MP4 files. Stops before the first video if a scene does not match the code.
// Usage: npm run export -- [example folder, scene or overview file]
import { findScenes, isDraft, loadChecked, videoPath } from "../checker/load.ts";
import { exportVideo } from "./video.ts";

try {
  const files = findScenes(process.argv[2] ?? "examples/payment-retry");
  const scenes = [];
  for (const file of files) scenes.push({ file, scene: (await loadChecked(file)).content });
  for (const { file, scene } of scenes) await exportVideo(scene, videoPath(file), isDraft(file));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
