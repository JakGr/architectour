import { join } from "node:path";
import { checkFeature, checkTopLevel, MAX_OVERVIEW_DURATION } from "../checker/overview.ts";
import { seconds } from "../checker/check.ts";
import { extract, findProjectFile } from "../extractor/extract.ts";
import type { SystemModel } from "../extractor/model.ts";
import { computeOverviewLayouts } from "../layout/layout.ts";
import { areaOf, FEATURE_OVERHEAD, OVERVIEW_END } from "../renderer/overview.ts";
import type { Feature, Overview } from "../renderer/types.ts";
import { validateOverview } from "../renderer/validate.ts";
import type { Ask } from "./claude.ts";
import { askUntilValid, CODE, MAX_CHARACTERS, readDocs, readTexts } from "./draft.ts";
import { featurePrompt, PLAN_SYSTEM_PROMPT, planPrompt, SYSTEM_PROMPT, type SourceText } from "./prompt.ts";
import { DRAFT_SCHEMA, PLAN_SCHEMA } from "./schema.ts";

/** Fewer areas or features are no overview. A single scene explains such a codebase better. */
const MIN_PARTS = 3;
/** Seconds of the intro. */
const MAX_INTRO = 40;
/** Seconds of one feature, even if the whole video would have more time left. */
const MAX_FEATURE = 55;

type PlannedFeature = Pick<Feature, "area" | "title"> & { topic: string; files: string[] };
type Plan = Pick<Overview, "title" | "areas" | "relations" | "intro"> & { features: PlannedFeature[] };

/**
 * Lets an LLM write an overview in two stages: first areas and features from the structure, then
 * each feature from the files it needs. Returns it once it passes all automatic checks.
 */
export async function draftOverview(
  folder: string,
  ask: Ask,
  report: (message: string) => void = () => {},
): Promise<Overview> {
  const code = `${CODE}/${findProjectFile(join(folder, CODE))}`;
  const model = await extract(join(folder, code));
  if (model.nodes.filter((node) => node.kind === "file").length < MIN_PARTS) throw tooSmall();

  const docs = selectDocs(readDocs(folder), report);
  const prompt = planPrompt(model, docs);
  if (prompt.length > MAX_CHARACTERS) {
    throw new Error(`The structure of the code has ${prompt.length} characters, the limit is ${MAX_CHARACTERS}`);
  }
  report("Areas and features");
  const plan = (await askUntilValid(
    { what: "plan", system: PLAN_SYSTEM_PROMPT, prompt, schema: PLAN_SCHEMA },
    async (answer) => problemsOfPlan(answer as Plan, model, folder, docs),
    ask,
    report,
  )) as Plan;

  const overview: Overview = { formatVersion: "0.1", ...plan, code, features: [] };
  const maxSeconds = secondsPerFeature(plan);
  for (const [i, planned] of plan.features.entries()) {
    report(`Feature ${i + 1} of ${plan.features.length}: ${planned.title}`);
    const task = {
      ...planned,
      area: plan.areas.find((area) => area.id === planned.area)!,
      otherAreas: plan.areas.filter((area) => area.id !== planned.area),
      maxSeconds,
    };
    const complete = (answer: unknown): Feature => ({ ...(answer as Feature), title: planned.title, area: planned.area });
    const sources = [...readTexts(folder, planned.files), ...docs];
    const answer = await askUntilValid(
      {
        what: `scene for "${planned.title}"`,
        system: SYSTEM_PROMPT,
        prompt: featurePrompt(task, onlyFiles(model, planned.files), sources),
        schema: DRAFT_SCHEMA,
      },
      (draft) => problemsOfFeature(complete(draft), overview, model, folder, maxSeconds),
      ask,
      report,
    );
    overview.features.push(complete(answer));
  }
  return overview;
}

function tooSmall(): Error {
  return new Error(
    `This codebase does not have ${MIN_PARTS} areas and features to show. Use "npm run draft" for a video about one feature`,
  );
}

/** Documents close to the root usually explain more, so they come first when there are too many. */
function selectDocs(docs: SourceText[], report: (message: string) => void): SourceText[] {
  const depth = ({ file }: SourceText) => file.split("/").length;
  let left = MAX_CHARACTERS / 4;
  const selected = docs
    .toSorted((a, b) => depth(a) - depth(b))
    .filter(({ content }) => {
      if (content.length > left) return false;
      left -= content.length;
      return true;
    });
  const skipped = docs.filter((doc) => !selected.includes(doc));
  if (skipped.length > 0) report(`Not used, too much text:\n- ${skipped.map(({ file }) => file).join("\n- ")}`);
  return selected;
}

function introSeconds(plan: Pick<Plan, "intro">): number {
  return plan.intro.reduce((sum, step) => sum + step.duration, 0);
}

function secondsPerFeature(plan: Plan): number {
  const available = MAX_OVERVIEW_DURATION - introSeconds(plan) - OVERVIEW_END;
  return Math.min(MAX_FEATURE, Math.floor(available / plan.features.length - FEATURE_OVERHEAD));
}

/** The facts about some files, including their relations to each other. */
function onlyFiles(model: SystemModel, files: string[]): Pick<SystemModel, "nodes" | "edges"> {
  const nodes = model.nodes.filter((node) => files.includes(node.file));
  const ids = new Set(nodes.map((node) => node.id));
  return { nodes, edges: model.edges.filter((edge) => ids.has(edge.from) && ids.has(edge.to)) };
}

function problemsOfPlan(plan: Plan, model: SystemModel, folder: string, docs: SourceText[]): string[] {
  // Asking again would only make the LLM invent parts.
  if (plan.areas.length < MIN_PARTS || plan.features.length < MIN_PARTS) throw tooSmall();
  const problems: string[] = [];
  const top: Overview = { formatVersion: "0.1", ...plan, features: [] };
  try {
    validateOverview(top);
    problems.push(...checkTopLevel(top, model));
    if (problems.length === 0) computeOverviewLayouts(top);
  } catch (error) {
    problems.push((error as Error).message);
  }

  const intro = introSeconds(plan);
  if (intro > MAX_INTRO) problems.push(`The intro takes ${seconds(intro)}, allowed are at most ${MAX_INTRO} s`);
  const known = new Set(model.nodes.map((node) => node.file));
  const docsLength = docs.reduce((sum, { content }) => sum + content.length, 0);
  for (const { title, area, files } of plan.features) {
    const name = `Feature "${title}"`;
    if (!plan.areas.some(({ id }) => id === area)) problems.push(`${name} refers to unknown area "${area}"`);
    else if (!files.some((file) => areaOf(file, plan.areas)?.id === area)) {
      problems.push(`${name} has no file of its area "${area}"`);
    }
    const missing = files.filter((file) => !known.has(file));
    problems.push(...missing.map((file) => `${name}: there is no analysed file "${file}"`));
    const homeless = files.filter((file) => known.has(file) && !areaOf(file, plan.areas));
    problems.push(...homeless.map((file) => `${name}: "${file}" belongs to no area`));
    if (missing.length > 0) continue;
    const length = readTexts(folder, files).reduce((sum, { content }) => sum + content.length, docsLength);
    if (length > MAX_CHARACTERS) {
      problems.push(`${name}: its files have ${length} characters, the limit is ${MAX_CHARACTERS}. Choose fewer files`);
    }
  }
  return problems;
}

async function problemsOfFeature(
  feature: Feature,
  overview: Overview,
  model: SystemModel,
  folder: string,
  maxSeconds: number,
): Promise<string[]> {
  try {
    const alone = validateOverview({ ...overview, features: [feature] });
    const problems = await checkFeature(feature, alone, model, folder, true);
    const total = feature.scenes.reduce((sum, step) => sum + step.duration, 0);
    if (total > maxSeconds) problems.push(`The scenes take ${seconds(total)}, allowed are at most ${maxSeconds} s`);
    // Throws if the scene does not fit on the canvas.
    if (problems.length === 0) computeOverviewLayouts(alone);
    return problems;
  } catch (error) {
    return [(error as Error).message];
  }
}
