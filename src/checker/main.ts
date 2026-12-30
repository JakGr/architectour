// Checks scenes and overviews against their code and the time limits.
// Usage: npm run check -- [example folder, scene or overview file]
import { findScenes, loadChecked } from "./load.ts";
import { filesWithoutArea } from "./overview.ts";
import { isOverview } from "../renderer/validate.ts";

try {
  for (const file of findScenes(process.argv[2] ?? "examples/payment-retry")) {
    // One broken scene must not hide the state of the others.
    try {
      const { content, model } = await loadChecked(file);
      if (isOverview(content)) {
        console.log(`"${content.title}": ${content.areas.length} areas and ${content.features.length} features match the code`);
        const missing = filesWithoutArea(content, model);
        if (missing.length > 0) console.log(`Files without an area, not part of the video:\n- ${missing.join("\n- ")}`);
      } else {
        const { title, elements, relations } = content;
        console.log(`"${title}": ${elements.length} elements and ${relations.length} relations match the code`);
      }
    } catch (error) {
      console.error((error as Error).message);
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
