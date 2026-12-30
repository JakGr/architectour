// Extracts the system model of a TypeScript or Python project.
// Usage: npm run extract -- [tsconfig.json or pyproject.toml] [output.json]
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { extract } from "./extract.ts";

const projectFile = process.argv[2] ?? "examples/payment-retry/code/tsconfig.json";
const output = resolve(process.argv[3] ?? "out/model.json");

try {
  const model = await extract(projectFile);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, `${JSON.stringify(model, null, 2)}\n`);
  console.log(`${output}\n${model.nodes.length} nodes, ${model.edges.length} edges`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
