import { computeLayout, computeOverviewLayouts } from "./layout/layout.ts";
import { overviewDuration, renderOverview } from "./renderer/overview.ts";
import { render, type RenderOptions } from "./renderer/render.ts";
import { totalDuration } from "./renderer/timeline.ts";
import type { Overview, Scene } from "./renderer/types.ts";
import { isOverview } from "./renderer/validate.ts";

/** What player and export need from a video, whatever its format is. */
export interface Film {
  /** Seconds. */
  duration: number;
  /** The SVG at a time in seconds. */
  frame: (t: number, options?: RenderOptions) => string;
}

/** Computes the layout of a valid scene or overview. Drafts say so in their titles. */
export function makeFilm(content: Scene | Overview, isDraft: boolean): Film {
  const mark = <T extends { title: string }>(part: T): T => (isDraft ? { ...part, title: `Draft: ${part.title}` } : part);
  if (isOverview(content)) {
    const overview = { ...mark(content), features: content.features.map(mark) };
    const layouts = computeOverviewLayouts(overview);
    return { duration: overviewDuration(overview), frame: (t, options) => renderOverview(overview, layouts, t, options) };
  }
  const scene = mark(content);
  const layout = computeLayout(scene);
  return { duration: totalDuration(scene), frame: (t, options) => render(scene, layout, t, options) };
}
