import { Graph, layout as runDagre } from "@dagrejs/dagre";
import { featureScenes, overviewScene, type OverviewLayouts } from "../renderer/overview.ts";
import { calloutHeight, edgePath, elementHeight, FRAME_LABEL_SIZE } from "../renderer/render.ts";
import { measure } from "../renderer/text.ts";
import type { CalloutSlot, DecisionAction, Layout, Overview, Point, Rect, Scene, TextAction } from "../renderer/types.ts";

/** Smallest canvas. Larger scenes get a larger canvas with the same shape, so everything looks smaller. */
const BASE = { width: 1920, height: 1080 };
/** At 1.5 the smallest text is still about 17 pixels high in a 1080p video. */
const SCALES = [1, 1.1, 1.2, 1.3, 1.4, 1.5];
const MARGIN = 40;
/** Area of the scene title, at the top left. */
const TITLE_HEIGHT = 110;
const GRID = 20;
const CALLOUT_WIDTHS = [420, 560, 680];
const WIDE_CALLOUT_WIDTHS = [1000, 760, 560];
/** Free space between a text box and any element. */
const CALLOUT_GAP = 40;

/** Free space between the frame and the elements in it. The top has room for the label. */
const FRAME_PADDING = { side: 30, top: 50 };
/** Key of the frame in the graph. IDs in scene files do not start with a null character. */
const FRAME = "\0frame";
/** Areas are wider, so that their summary fits on few lines. */
const AREA_WIDTH = 440;

type Callout = TextAction | DecisionAction;

/** One layout for the overview and one per feature, see ADR 0015. */
export function computeOverviewLayouts(overview: Overview): OverviewLayouts {
  const named = (name: string, scene: Scene): Layout => {
    try {
      return computeLayout(scene);
    } catch (error) {
      throw new Error(`${name}: ${(error as Error).message}`);
    }
  };
  return {
    top: named("Overview", overviewScene(overview)),
    features: featureScenes(overview).map((scene) => named(`Feature "${scene.title}"`, scene)),
  };
}

/**
 * Computes one layout for all elements of the scene, see ADR 0008. The same scene always gets the
 * same layout.
 */
export function computeLayout(scene: Scene): Layout {
  for (const scale of SCALES) {
    const size = { width: Math.round(BASE.width * scale), height: Math.round(BASE.height * scale) };
    const candidates = (["TB", "LR"] as const).flatMap((direction) => {
      const graph = placeElements(scene, direction, size);
      return graph ? (placeCallouts(scene, graph) ?? []) : [];
    });
    candidates.sort((a, b) => a.cost - b.cost);
    if (candidates[0]) return candidates[0].layout;
  }
  throw new Error("The scene has too many elements or texts to stay readable. Split it into several videos");
}

type Placed = Omit<Layout, "callouts" | "defaultCallout">;

/** Undefined if the elements do not fit on the canvas. */
function placeElements(
  scene: Scene,
  direction: "TB" | "LR",
  size: { width: number; height: number },
): Placed | undefined {
  const graph = new Graph({ multigraph: true, compound: scene.frame !== undefined });
  graph.setGraph({ rankdir: direction, nodesep: 80, ranksep: 110 });
  graph.setDefaultEdgeLabel(() => ({}));
  // The bars of a queue take extra space. One width for all elements looks calmer.
  const width = Math.max(
    scene.elements.some((e) => e.kind === "area") ? AREA_WIDTH : 320,
    ...scene.elements.map((e) => Math.ceil(measure(e.label, 34, 700)) + (e.kind === "queue" ? 110 : 60)),
  );
  for (const element of scene.elements) graph.setNode(element.id, { width, height: elementHeight(element, width) });
  if (scene.frame) {
    graph.setNode(FRAME, {});
    for (const id of scene.frame.elements) graph.setParent(id, FRAME);
  }
  for (const { id, from, to, label = "" } of scene.relations) {
    graph.setEdge(from, to, { width: Math.ceil(measure(label, 26, 400)) + 30, height: 40, labelpos: "c" }, id);
  }
  runDagre(graph);

  const { width: graphWidth = 0, height: graphHeight = 0 } = graph.graph() as { width?: number; height?: number };
  const framed = scene.frame && paddedFrame(scene.frame.elements.map((id) => graph.node(id) as Rect));
  // The padding of the frame may reach over the edge of the graph.
  const left = Math.min(0, framed?.x ?? 0);
  const above = Math.min(0, framed?.y ?? 0);
  const usedWidth = Math.max(graphWidth, framed ? framed.x + framed.width : 0) - left;
  const usedHeight = Math.max(graphHeight, framed ? framed.y + framed.height : 0) - above;
  const top = TITLE_HEIGHT;
  if (usedWidth > size.width - 2 * MARGIN || usedHeight > size.height - top - MARGIN) return undefined;
  const dx = (size.width - usedWidth) / 2 - left;
  const dy = top + (size.height - top - MARGIN - usedHeight) / 2 - above;
  const move = (p: Point): Point => ({ x: Math.round(p.x + dx), y: Math.round(p.y + dy) });

  const nodes: Record<string, Rect> = {};
  for (const { id } of scene.elements) {
    const node = graph.node(id) as Rect;
    const c = move(node);
    nodes[id] = { x: c.x - width / 2, y: c.y - node.height / 2, width, height: node.height };
  }
  const edges: Layout["edges"] = {};
  for (const { id, from, to } of scene.relations) {
    const edge = graph.edge(from, to, id) as Point & { points: Point[] };
    // The first and last point lie on the borders of the elements; the renderer computes them itself.
    edges[id] = { bends: edge.points.slice(1, -1).map(move), label: move(edge) };
  }
  if (!framed) return { ...size, nodes, edges };

  const frame = { ...framed, ...move(framed) };
  const outside = scene.elements.filter(({ id }) => !scene.frame!.elements.includes(id));
  if (outside.some(({ id }) => overlaps(frame, nodes[id]!, 10))) return undefined;
  const paths = scene.relations.flatMap((relation) => samples(edgePath(relation, { nodes, edges })));
  const label = placeFrameLabel(scene.frame!.label, frame, Object.values(nodes), paths);
  return label && { ...size, nodes, edges, frame: { ...frame, label } };
}

/** Prefers the inside of the frame. Undefined if arrows or elements are in the way everywhere. */
function placeFrameLabel(text: string, frame: Rect, nodes: Rect[], paths: Point[]): Point | undefined {
  const left = frame.x + 28;
  const right = frame.x + frame.width - 28 - measure(text, FRAME_LABEL_SIZE, 700);
  const heights = [frame.y + 38, frame.y - 14, frame.y + frame.height + 34];
  return heights
    .flatMap((y) => [{ x: left, y }, { x: right, y }])
    .find((label) => {
      const rect = frameLabelRect(text, label);
      const free = rect.y >= TITLE_HEIGHT || label.y > frame.y;
      return free && !nodes.some((node) => overlaps(rect, node, 0)) && !paths.some((p) => contains(rect, p, 6));
    });
}

function frameLabelRect(text: string, label: Point): Rect {
  return { x: label.x, y: label.y - 24, width: measure(text, FRAME_LABEL_SIZE, 700), height: 30 };
}

/** The frame around elements, whose positions are centres as dagre returns them. */
function paddedFrame(centres: Rect[]): Rect {
  const x = Math.min(...centres.map((r) => r.x - r.width / 2)) - FRAME_PADDING.side;
  const y = Math.min(...centres.map((r) => r.y - r.height / 2)) - FRAME_PADDING.top;
  return {
    x,
    y,
    width: Math.max(...centres.map((r) => r.x + r.width / 2)) + FRAME_PADDING.side - x,
    height: Math.max(...centres.map((r) => r.y + r.height / 2)) + FRAME_PADDING.side - y,
  };
}

/** Undefined if a text box has no free place. */
function placeCallouts(scene: Scene, placed: Placed): { layout: Layout; cost: number } | undefined {
  const byAnchor = new Map<string | undefined, Callout[]>();
  for (const action of scene.scenes.flatMap((step) => step.actions)) {
    if (action.type !== "text" && action.type !== "decision") continue;
    byAnchor.set(action.anchor, [...(byAnchor.get(action.anchor) ?? []), action]);
  }
  const paths = scene.relations.map((relation) => samples(edgePath(relation, placed)));
  const labels = scene.relations.map(({ id, label = "" }): Rect => {
    const { x, y } = placed.edges[id]!.label;
    const width = measure(label, 26, 400);
    return { x: x - width / 2, y: y - 15, width, height: 30 };
  });

  if (scene.frame && placed.frame) labels.push(frameLabelRect(scene.frame.label, placed.frame.label));

  const callouts: Record<string, CalloutSlot> = {};
  let defaultCallout: CalloutSlot = { x: MARGIN, y: TITLE_HEIGHT, width: 1000 };
  let cost = 0;
  for (const [anchor, actions] of byAnchor) {
    const best = findSlot(placed, anchor, actions, paths, labels);
    if (!best) return undefined;
    cost += best.cost;
    if (anchor === undefined) defaultCallout = best.slot;
    else callouts[anchor] = best.slot;
  }
  return { layout: { ...placed, callouts, defaultCallout }, cost };
}

function findSlot(
  placed: Placed,
  anchor: string | undefined,
  actions: Callout[],
  paths: Point[][],
  labels: Rect[],
): { slot: CalloutSlot; cost: number } | undefined {
  const obstacles = Object.values(placed.nodes);
  const others = Object.entries(placed.nodes)
    .filter(([id]) => id !== anchor)
    .map(([, rect]) => rect);
  const target = anchor === undefined ? undefined : placed.nodes[anchor]!;
  let best: { slot: CalloutSlot; cost: number } | undefined;

  for (const width of target ? CALLOUT_WIDTHS : WIDE_CALLOUT_WIDTHS) {
    // All texts of an element share one place, so it has to fit the tallest.
    const height = Math.max(...actions.map((action) => calloutHeight(action, width)));
    for (let y = TITLE_HEIGHT; y + height <= placed.height - MARGIN / 2; y += GRID) {
      for (let x = MARGIN; x + width <= placed.width - MARGIN; x += GRID) {
        const rect = { x, y, width, height };
        if (obstacles.some((o) => overlaps(rect, o, CALLOUT_GAP))) continue;
        // Covering an arrow is allowed, but only if there is no better place.
        const covered = paths.flat().filter((p) => contains(rect, p, 10)).length;
        const coveredLabels = labels.filter((label) => overlaps(rect, label, 10)).length;
        let cost = covered * 40 + coveredLabels * 5000;
        if (target) {
          const from = middle(rect);
          const to = middle(target);
          const pointer = samples([from, to]);
          if (others.some((o) => pointer.some((p) => contains(o, p, 0)))) continue;
          const crossed = pointer.filter((p) => !contains(rect, p, 0) && !contains(target, p, 0));
          cost += gapBetween(rect, target) + Math.hypot(from.x - to.x, from.y - to.y) / 4;
          cost += crossed.filter((p) => labels.some((label) => contains(label, p, 15))).length * 400;
        } else {
          // A text without an anchor belongs to the whole picture: centred, close to the bottom.
          cost += Math.abs(x + width / 2 - placed.width / 2) + (placed.height - y - height);
        }
        if (!best || cost < best.cost) best = { slot: { x, y, width }, cost };
      }
    }
  }
  return best;
}

function middle(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

function contains(rect: Rect, p: Point, margin: number): boolean {
  return (
    p.x > rect.x - margin &&
    p.x < rect.x + rect.width + margin &&
    p.y > rect.y - margin &&
    p.y < rect.y + rect.height + margin
  );
}

function overlaps(a: Rect, b: Rect, gap: number): boolean {
  return a.x < b.x + b.width + gap && b.x < a.x + a.width + gap && a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;
}

function gapBetween(a: Rect, b: Rect): number {
  const dx = Math.max(0, b.x - a.x - a.width, a.x - b.x - b.width);
  const dy = Math.max(0, b.y - a.y - a.height, a.y - b.y - b.height);
  return Math.hypot(dx, dy);
}

/** Points along a polyline, about 20 units apart. */
function samples(path: Point[]): Point[] {
  return path.flatMap((from, i) => {
    const to = path[i + 1];
    if (!to) return [from];
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 20));
    return Array.from({ length: steps }, (_, s) => ({
      x: from.x + ((to.x - from.x) * s) / steps,
      y: from.y + ((to.y - from.y) * s) / steps,
    }));
  });
}
