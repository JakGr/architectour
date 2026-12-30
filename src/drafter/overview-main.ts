// Lets Claude draft a video about the whole codebase in an example folder, checks and exports it.
// Sends the structure of the code, and the files of the chosen features, to Anthropic through the
// Claude Code CLI.
// Usage: npm run overview -- <example folder>
import { relative, resolve } from "node:path";
import { videoPath } from "../checker/load.ts";
import { exportVideo } from "../export/video.ts";
import { askClaude } from "./claude.ts";
import { saveDraft } from "./draft.ts";
import { draftOverview } from "./overview.ts";

const folderArgument = process.argv[2];

try {
  if (!folderArgument) throw new Error("Usage: npm run overview -- <example folder>");
  const folder = resolve(folderArgument);
  const overview = await draftOverview(folder, askClaude, console.log);
  const file = saveDraft(overview, folder);
  await exportVideo(overview, videoPath(file), true);
  console.log(`\nThe draft passes all automatic checks. Nobody has checked the texts yet.`);
  console.log(`Watch the video, then run: npm run approve -- ${relative(".", file).replaceAll("\\", "/")}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
