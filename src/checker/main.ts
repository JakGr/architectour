// Checks scenes against their code and the time limits.
// Usage: npm run check -- [example folder or scene file]
import { findScenes, loadChecked } from "./load.ts";

try {
  for (const file of findScenes(process.argv[2] ?? "examples/payment-retry")) {
    // One broken scene must not hide the state of the others.
    try {
      const { title, elements, relations } = await loadChecked(file);
      console.log(`"${title}": ${elements.length} elements and ${relations.length} relations match the code`);
    } catch (error) {
      console.error((error as Error).message);
      process.exitCode = 1;
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
