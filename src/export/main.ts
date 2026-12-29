// Exports an example folder with a scene.json as an MP4. Stops if the scene does not match the code.
// Usage: npm run export -- [folder] [output.mp4]
import { basename, join, resolve } from "node:path";
import { loadChecked } from "../checker/load.ts";
import { exportVideo } from "./video.ts";

const folder = resolve(process.argv[2] ?? "examples/payment-retry");
const output = resolve(process.argv[3] ?? join("out", `${basename(folder)}.mp4`));

try {
  await exportVideo(loadChecked(folder), output);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
