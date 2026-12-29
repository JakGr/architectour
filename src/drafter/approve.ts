// Shows the texts of a draft and turns it into the final scene if a person agrees.
// Usage: npm run approve -- <folder>
import { existsSync, renameSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { DRAFT_FILE, loadChecked, SCENE_FILE } from "../checker/load.ts";

try {
  const folder = resolve(process.argv[2] ?? "");
  const draft = join(folder, DRAFT_FILE);
  if (!existsSync(draft)) throw new Error(`There is no draft: ${draft}`);
  if (!process.stdin.isTTY) throw new Error("A person has to approve the draft, in a terminal");

  const scene = loadChecked(folder, true);
  console.log(`\n${scene.title}\n`);
  for (const action of scene.scenes.flatMap((step) => step.actions)) {
    if (action.type === "text") console.log(`- ${action.text}\n`);
    if (action.type === "decision") {
      console.log(`- Decision: ${action.choice}\n  Instead of: ${action.alternative}\n  Why: ${action.reason}`);
      console.log(`  Source: "${action.source?.quote}" (${action.source?.file})\n`);
    }
  }

  const target = join(folder, SCENE_FILE);
  const effect = existsSync(target) ? `This replaces the current ${SCENE_FILE}. ` : "";
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question(`${effect}Is everything correct? (y/N) `);
  terminal.close();
  if (answer.trim().toLowerCase() === "y") {
    renameSync(draft, target);
    console.log(`Approved: ${target}`);
  } else {
    console.log("Not approved. The draft stays as it is.");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
