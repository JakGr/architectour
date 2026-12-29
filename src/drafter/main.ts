// Lets Claude draft a scene for the code in a folder, checks it and exports a draft video.
// Sends the code to Anthropic through the Claude Code CLI.
// Usage: npm run draft -- <folder> [topic]
import { writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { DRAFT_FILE } from "../checker/load.ts";
import { exportVideo } from "../export/video.ts";
import { askClaude } from "./claude.ts";
import { draftScene } from "./draft.ts";

const [folderArgument, topic] = process.argv.slice(2);

try {
  if (!folderArgument) throw new Error("Usage: npm run draft -- <folder> [topic]");
  const folder = resolve(folderArgument);
  const scene = await draftScene(folder, topic, askClaude, console.log);
  writeFileSync(join(folder, DRAFT_FILE), `${JSON.stringify(scene, null, 2)}\n`);
  await exportVideo({ ...scene, title: `Draft: ${scene.title}` }, resolve("out", `${basename(folder)}.draft.mp4`));
  console.log(`\nThe draft passes all automatic checks. Nobody has checked the texts yet.`);
  console.log(`Watch the video, then run: npm run approve -- ${folderArgument}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
