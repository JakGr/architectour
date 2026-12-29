// Lets Claude draft a scene for the code in an example folder, checks it and exports a draft video.
// Sends the code to Anthropic through the Claude Code CLI.
// Usage: npm run draft -- <example folder> [topic]
import { relative, resolve } from "node:path";
import { videoPath } from "../checker/load.ts";
import { exportVideo } from "../export/video.ts";
import { askClaude } from "./claude.ts";
import { draftScene, saveDraft } from "./draft.ts";

const [folderArgument, topic] = process.argv.slice(2);

try {
  if (!folderArgument) throw new Error("Usage: npm run draft -- <example folder> [topic]");
  const folder = resolve(folderArgument);
  const scene = await draftScene(folder, topic, askClaude, console.log);
  const file = saveDraft(scene, folder);
  await exportVideo(scene, videoPath(file), true);
  console.log(`\nThe draft passes all automatic checks. Nobody has checked the texts yet.`);
  console.log(`Watch the video, then run: npm run approve -- ${relative(".", file).replaceAll("\\", "/")}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
