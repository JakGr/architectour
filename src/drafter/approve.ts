// Shows the texts of a draft and turns it into the final scene or overview if a person agrees.
// Usage: npm run approve -- <file.draft.json>
import { existsSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { DRAFT_ENDING, isDraft, loadChecked } from "../checker/load.ts";
import { filesWithoutArea } from "../checker/overview.ts";
import type { SystemModel } from "../extractor/model.ts";
import type { Overview, SceneStep } from "../renderer/types.ts";
import { isOverview } from "../renderer/validate.ts";

try {
  const draft = resolve(process.argv[2] ?? "");
  if (!isDraft(draft)) throw new Error(`Usage: npm run approve -- <file ending with ${DRAFT_ENDING}>`);
  if (!existsSync(draft)) throw new Error(`There is no draft: ${draft}`);
  const target = draft.slice(0, -DRAFT_ENDING.length) + ".json";
  if (existsSync(target)) throw new Error(`There already is a file with this name: ${target}`);
  if (!process.stdin.isTTY) throw new Error("A person has to approve the draft, in a terminal");

  const { content, model } = await loadChecked(draft);
  console.log(`\n${content.title}\n`);
  if (isOverview(content)) showOverview(content, model);
  else showTexts(content.scenes);

  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question(
    isOverview(content) ? "Are the texts, the areas and the choice of features correct? (y/N) " : "Is everything correct? (y/N) ",
  );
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

function showOverview(overview: Overview, model: SystemModel): void {
  console.log("Areas\n");
  for (const { label, summary, files } of overview.areas) console.log(`- ${label}: ${summary}\n  Files: ${files.join(", ")}\n`);
  console.log(`Files without an area: ${filesWithoutArea(overview, model).join(", ") || "none"}\n`);
  console.log("Introduction\n");
  showTexts(overview.intro);
  for (const [i, feature] of overview.features.entries()) {
    console.log(`Feature ${i + 1}: ${feature.title}\n`);
    showTexts(feature.scenes);
  }
}

function showTexts(steps: SceneStep[]): void {
  for (const action of steps.flatMap((step) => step.actions)) {
    if (action.type === "text") console.log(`- ${action.text}\n`);
    if (action.type === "decision") {
      console.log(`- Decision: ${action.choice}\n  Instead of: ${action.alternative}\n  Why: ${action.reason}`);
      console.log(`  Source: "${action.source?.quote}" (${action.source?.file})\n`);
    }
  }
}
