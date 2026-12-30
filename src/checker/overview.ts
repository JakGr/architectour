import type { SystemModel } from "../extractor/model.ts";
import { areaOf, covers, overviewDuration } from "../renderer/overview.ts";
import type { Feature, Overview } from "../renderer/types.ts";
import { checkReadingTimes, checkStructure, codeDirection, seconds } from "./check.ts";
import { checkSources } from "./sources.ts";

/** Limit from ADR 0014, in seconds. */
export const MAX_OVERVIEW_DURATION = 300;

/**
 * Compares an overview with the facts from the code and with the time limits. Returns one message
 * per problem. Expects an overview that validateOverview() has accepted.
 */
export async function checkOverview(
  overview: Overview,
  model: SystemModel,
  folder: string,
  draft: boolean,
): Promise<string[]> {
  const total = overviewDuration(overview);
  const features = await Promise.all(overview.features.map((f) => checkFeature(f, overview, model, folder, draft)));
  return [
    ...checkTopLevel(overview, model),
    ...(await checkSources({ scenes: overview.intro }, folder, draft)),
    ...features.flat(),
    ...(total > MAX_OVERVIEW_DURATION
      ? [`The video takes ${seconds(total)}, allowed are at most ${MAX_OVERVIEW_DURATION} s`]
      : []),
  ];
}

/** Everything that is visible before the first zoom. */
export function checkTopLevel(overview: Overview, model: SystemModel): string[] {
  return [...checkAreas(overview, model), ...checkAreaRelations(overview, model), ...checkReadingTimes(overview.intro)];
}

export async function checkFeature(
  feature: Feature,
  overview: Pick<Overview, "areas">,
  model: SystemModel,
  folder: string,
  draft: boolean,
): Promise<string[]> {
  const homeless = feature.elements.filter((e) => e.ref !== undefined && !areaOf(e.ref, overview.areas));
  return [
    ...checkStructure(feature, model),
    ...homeless.map((e) => `Element "${e.id}": "${e.ref}" belongs to no area`),
    ...checkReadingTimes(feature.scenes),
    ...(await checkSources(feature, folder, draft)),
  ].map((problem) => `Feature "${feature.title}": ${problem}`);
}

/** Files that the video leaves out. Not a problem, but a person should know about them. */
export function filesWithoutArea({ areas }: Pick<Overview, "areas">, model: SystemModel): string[] {
  return filesOf(model).filter((file) => !areaOf(file, areas));
}

function filesOf(model: SystemModel): string[] {
  return model.nodes.filter((node) => node.kind === "file").map((node) => node.file);
}

function checkAreas({ areas }: Overview, model: SystemModel): string[] {
  const files = filesOf(model);
  const missing = areas.flatMap((area) => {
    const name = `Area "${area.id}"`;
    if (area.files.length === 0) return [`${name} has no files`];
    return area.files
      .filter((entry) => !files.some((file) => covers(entry, file)))
      .map((entry) => `${name}: there is no analysed file or folder "${entry}"`);
  });
  const shared = files.flatMap((file) => {
    const owners = areas.filter((area) => area.files.some((entry) => covers(entry, file)));
    return owners.length > 1 ? [`"${file}" belongs to several areas: ${owners.map((area) => area.id).join(", ")}`] : [];
  });
  return [...missing, ...shared];
}

function checkAreaRelations({ areas, relations }: Overview, model: SystemModel): string[] {
  const nodeFiles = new Map(model.nodes.map((node) => [node.id, node.file]));
  const areaOfNode = (id: string) => areaOf(nodeFiles.get(id) ?? id, areas)?.id;
  const inCode = new Set(model.edges.map((edge) => `${areaOfNode(edge.from)} -> ${areaOfNode(edge.to)}`));
  return relations.flatMap((relation) => {
    const { from, to } = codeDirection(relation);
    if (inCode.has(`${from} -> ${to}`)) return [];
    const hint = inCode.has(`${to} -> ${from}`) ? ". The code has the opposite direction" : "";
    return [`Relation "${relation.id}": no file of area "${from}" uses a file of area "${to}"${hint}`];
  });
}
