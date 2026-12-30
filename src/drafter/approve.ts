// Shows the texts of a draft and turns it into the final scene if a person agrees.
// Usage: npm run approve -- <scene.draft.json>
import { existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { DRAFT_ENDING, isDraft, loadChecked } from "../checker/load.ts";

try {
  const draft = resolve(process.argv[2] ?? "");
  if (!isDraft(draft)) throw new Error(`Usage: npm run approve -- <file ending with ${DRAFT_ENDING}>`);
  if (!existsSync(draft)) throw new Error(`There is no draft: ${draft}`);
  const target = draft.slice(0, -DRAFT_ENDING.length) + ".json";
  if (existsSync(target)) throw new Error(`There already is a scene with this name: ${target}`);
  if (!process.stdin.isTTY) throw new Error("A person has to approve the draft, in a terminal");

  const scene = await loadChecked(draft);
  console.log(`\n${scene.title}\n`);
  for (const action of scene.scenes.flatMap((step) => step.actions)) {
    if (action.type === "text") console.log(`- ${action.text}\n`);
    if (action.type === "decision") {
      console.log(`- Decision: ${action.choice}\n  Instead of: ${action.alternative}\n  Why: ${action.reason}`);
      console.log(`  Source: "${action.source?.quote}" (${action.source?.file})\n`);
    }
  }

  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question("Is everything correct? (y/N) ");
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
