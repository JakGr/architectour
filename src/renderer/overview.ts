import { num, renderPicture, renderTitle, svgDocument, type RenderOptions } from "./render.ts";
import { ramp, totalDuration } from "./timeline.ts";
import type { Area, Layout, Overview, Rect, Scene, SceneElement } from "./types.ts";

/** Seconds on the overview before each zoom, with the next area highlighted. */
const HOLD = 1.5;
const ZOOM = 1.5;
/** Seconds on the overview after the last feature. */
const END = 2.5;
/** Seconds that every feature takes in addition to its own scenes. */
export const FEATURE_OVERHEAD = HOLD + 2 * ZOOM;
export const OVERVIEW_END = END;

const SIZE = { width: 1920, height: 1080 };

/** One layout per level, see ADR 0015. */
export interface OverviewLayouts {
  top: Layout;
  /** In the order of the features. */
  features: Layout[];
}

/** The area that contains a file or a declaration in it. */
export function areaOf(ref: string, areas: Area[]): Area | undefined {
  const file = ref.split("#")[0]!;
  return areas.find((area) => area.files.some((entry) => covers(entry, file)));
}

/** Whether an entry of an area is this file or a folder around it. */
export function covers(entry: string, file: string): boolean {
  const path = entry.replace(/\/+$/, "");
  return file === path || file.startsWith(`${path}/`);
}

/** The top level as a scene that lasts as long as the whole video. */
export function overviewScene(overview: Overview): Scene {
  return {
    formatVersion: overview.formatVersion,
    title: overview.title,
    elements: overview.areas.map(({ id, label, summary }) => ({ id, label, kind: "area", note: summary })),
    relations: overview.relations,
    scenes: [
      ...overview.intro,
      ...overview.features.map((feature, i) => {
        const inside = HOLD + ZOOM + totalOf(feature);
        return {
          id: `feature-${i + 1}`,
          duration: inside + ZOOM,
          actions: [
            { at: 0, type: "highlight" as const, targets: [feature.area] },
            { at: inside, type: "mark" as const, targets: [feature.area] },
          ],
        };
      }),
      { id: "end", duration: END, actions: [] },
    ],
  };
}

/**
 * The features as scenes. Elements of the area stand inside a frame, all others outside of it with
 * the name of their area.
 */
export function featureScenes(overview: Overview): Scene[] {
  return overview.features.map(({ area: id, ...feature }) => {
    const area = overview.areas.find((a) => a.id === id)!;
    const home = (element: SceneElement) =>
      element.ref === undefined ? undefined : areaOf(element.ref, overview.areas);
    return {
      ...feature,
      formatVersion: overview.formatVersion,
      elements: feature.elements.map((element) => {
        const other = home(element);
        return other && other !== area ? { ...element, note: `in ${other.label}` } : element;
      }),
      frame: { label: area.label, elements: feature.elements.filter((e) => home(e) === area).map((e) => e.id) },
    };
  });
}

function totalOf(feature: Pick<Scene, "scenes">): number {
  return feature.scenes.reduce((sum, step) => sum + step.duration, 0);
}

export function overviewDuration(overview: Overview): number {
  return totalDuration(overviewScene(overview));
}

/** Returns the SVG for time `t` in seconds. Same arguments, same string. */
export function renderOverview(
  overview: Overview,
  layouts: OverviewLayouts,
  t: number,
  options: RenderOptions = {},
): string {
  const top = overviewScene(overview);
  const topPicture = () => renderPicture(top, layouts.top, t, options);

  let start = overview.intro.reduce((sum, step) => sum + step.duration, 0) + HOLD + ZOOM;
  for (const [i, feature] of overview.features.entries()) {
    const duration = totalOf(feature);
    const inside = Math.min(1, (t - start) / ZOOM + 1, 1 - (t - start - duration) / ZOOM);
    if (inside > 0) {
      const zoom = options.reducedMotion ? (inside >= 0.5 ? 1 : 0) : ramp(inside, 0, 1);
      const layout = layouts.features[i]!;
      const scene = featureScenes(overview)[i]!;
      const time = Math.min(duration, Math.max(0, t - start));
      const from = scaled(layouts.top.nodes[feature.area]!, layouts.top);
      const cameras = zoomCameras(from, scaled(layout.frame!, layout), zoom);
      const blend = ramp(zoom, 0.3, 0.5);
      return svgDocument(overview.title, SIZE, [
        blend < 1 ? layer(layouts.top, cameras.outer, 1 - blend, topPicture()) : "",
        blend > 0 ? layer(layout, cameras.inner, blend, renderPicture(scene, layout, time, options)) : "",
        // One title after the other, because both have the same place.
        zoom < 0.5 ? layer(layouts.top, STILL, 1 - 2 * zoom, renderTitle(top.title)) : "",
        zoom > 0.5 ? layer(layout, STILL, 2 * zoom - 1, renderTitle(scene.title)) : "",
      ]);
    }
    start += duration + ZOOM + HOLD + ZOOM;
  }
  return svgDocument(overview.title, SIZE, [layer(layouts.top, STILL, 1, renderTitle(top.title) + topPicture())]);
}

/** Moves the point p to p * scale + (x, y). */
interface Camera {
  scale: number;
  x: number;
  y: number;
}

const STILL: Camera = { scale: 1, x: 0, y: 0 };

/** Layouts can have different canvas sizes, so each one is scaled to the size of the video. */
function layer(layout: Layout, camera: Camera, opacity: number, content: string): string {
  // More digits than for positions, because the scale is multiplied with them.
  const scale = Math.round(((camera.scale * SIZE.width) / layout.width) * 1e5) / 1e5;
  return `<g opacity="${num(opacity)}" transform="translate(${num(camera.x)} ${num(camera.y)}) scale(${scale})">${content}</g>`;
}

function scaled({ x, y, width, height }: Rect, layout: Layout): Rect {
  const factor = SIZE.width / layout.width;
  return { x: x * factor, y: y * factor, width: width * factor, height: height * factor };
}

/**
 * Cameras for the overview and the feature. At 0 the overview stands still and the feature is as
 * small as the box; at 1 the feature stands still and the box is as large as the frame.
 */
function zoomCameras(box: Rect, frame: Rect, zoom: number): { outer: Camera; inner: Camera } {
  const full = Math.max(frame.width / box.width, frame.height / box.height);
  const x = frame.x + frame.width / 2 - full * (box.x + box.width / 2);
  const y = frame.y + frame.height / 2 - full * (box.y + box.height / 2);
  // A constant factor per second looks like a steady movement towards one point.
  const scale = full ** zoom;
  const share = Math.abs(full - 1) < 1e-6 ? zoom : (scale - 1) / (full - 1);
  const outer = { scale, x: x * share, y: y * share };
  const inner = scale / full;
  return { outer, inner: { scale: inner, x: outer.x - inner * x, y: outer.y - inner * y } };
}
