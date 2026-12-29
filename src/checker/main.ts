// Checks a scene against its code and the time limits.
// Usage: npm run check -- [folder]
import { loadChecked } from "./load.ts";

try {
  const { scene } = loadChecked(process.argv[2] ?? "examples/payment-retry");
  console.log(`"${scene.title}": ${scene.elements.length} elements and ${scene.relations.length} relations match the code`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
