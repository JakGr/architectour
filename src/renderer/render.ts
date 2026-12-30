import { escapeXml, wrap, type FontWeight } from "./text.ts";
import { stateAt, type FrameState } from "./timeline.ts";
import type { DecisionAction, Layout, Point, Rect, Relation, Scene, SceneElement, TextAction } from "./types.ts";

export interface RenderOptions {
  /** Replaces fades by hard cuts and the moving flow dot by a highlighted arrow. */
  reducedMotion?: boolean;
}

const COLORS = {
  background: "#f6f7f9",
  ink: "#1b2430",
  line: "#5b6675",
  node: "#ffffff",
  highlight: "#1d5fd1",
  highlightFill: "#e3edfd",
  flow: "#c2410c",
  failed: "#b00020",
  callout: "#1b2430",
  calloutText: "#ffffff",
  calloutMuted: "#c3ccd8",
  explained: "#1a7f4b",
};
const DIMMED_OPACITY = 0.25;

/** Returns the SVG for time `t` in seconds. Same arguments, same string. */
export function render(scene: Scene, layout: Layout, t: number, options: RenderOptions = {}): string {
  return svgDocument(scene.title, layout, [renderTitle(scene.title), renderPicture(scene, layout, t, options)]);
}

export function svgDocument(title: string, size: { width: number; height: number }, content: string[]): string {
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.width} ${size.height}" ` +
      `font-family="Inter, sans-serif" role="img" aria-label="${escapeXml(title)}">`,
    `<rect width="${size.width}" height="${size.height}" fill="${COLORS.background}"/>`,
    ...content,
    "</svg>",
  ];
  return parts.filter(Boolean).join("\n");
}

export function renderTitle(title: string): string {
  return `<text x="60" y="92" font-size="40" font-weight="700" fill="${COLORS.ink}">${escapeXml(title)}</text>`;
}

/** Everything a scene shows at time `t`, without background and title. */
export function renderPicture(scene: Scene, layout: Layout, t: number, options: RenderOptions = {}): string {
  const reducedMotion = options.reducedMotion ?? false;
  const state = stateAt(scene, t, reducedMotion);
  const parts = [
    scene.frame && layout.frame ? renderFrame(scene.frame.label, layout.frame) : "",
    ...scene.relations.map((relation) => renderRelation(relation, scene, layout, state)),
    ...scene.elements.map((element) => renderElement(element, layout, state)),
    ...(reducedMotion ? [] : scene.relations.map((relation) => renderFlowDot(relation, layout, state))),
    ...state.callouts.map(({ action, opacity }) => renderCallout(action, opacity, layout)),
  ];
  return parts.filter(Boolean).join("\n");
}

function renderFrame(text: string, { x, y, width, height, label }: NonNullable<Layout["frame"]>): string {
  return (
    `<rect x="${num(x)}" y="${num(y)}" width="${num(width)}" height="${num(height)}" rx="24" ` +
    `fill="${COLORS.background}" stroke="${COLORS.line}" stroke-width="3"/>` +
    lines([text], label.x, label.y, FRAME_LABEL_SIZE, 700, COLORS.line, "start")
  );
}

export const FRAME_LABEL_SIZE = 28;

const LABEL_SIZE = 34;
const NOTE_SIZE = 24;

function noteLines(element: SceneElement, width: number): string[] {
  return element.note ? wrap(element.note, width - (element.kind === "queue" ? 90 : 48), NOTE_SIZE, 400) : [];
}

/** Height of the box of an element with the given width. */
export function elementHeight(element: SceneElement, width: number): number {
  const count = noteLines(element, width).length;
  if (count === 0) return 120;
  return Math.max(120, Math.ceil((LABEL_SIZE + count * NOTE_SIZE) * LINE_HEIGHT) + (element.kind === "database" ? 76 : 56));
}

/** Label with a note below it, centred as one block. */
function labelWithNote(element: SceneElement, rect: Rect, note: string[]): string {
  const { x, y } = center(rect);
  // The upper edge of a database takes space from its label.
  const top = y - ((LABEL_SIZE + note.length * NOTE_SIZE) * LINE_HEIGHT) / 2 + (element.kind === "database" ? 14 : 0);
  return (
    lines([element.label], x, top + LABEL_SIZE, LABEL_SIZE, 700, COLORS.ink, "middle") +
    lines(note, x, top + LABEL_SIZE * LINE_HEIGHT + NOTE_SIZE, NOTE_SIZE, 400, COLORS.line, "middle")
  );
}

/** Tick at the corner of a box that has been explained. */
function explainedMark(rect: Rect, opacity: number): string {
  const [x, y] = [rect.x + rect.width - 8, rect.y + 8];
  return (
    `<g opacity="${num(opacity)}"><circle cx="${num(x)}" cy="${num(y)}" r="24" fill="${COLORS.explained}" stroke="#ffffff" stroke-width="4"/>` +
    `<path d="M${num(x - 10)} ${num(y + 1)}L${num(x - 3)} ${num(y + 8)}L${num(x + 11)} ${num(y - 8)}" fill="none" ` +
    `stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`
  );
}

function opacityOf(id: string, state: FrameState): number {
  return (state.shown.get(id) ?? 0) * (1 - (state.dimmed.get(id) ?? 0) * (1 - DIMMED_OPACITY));
}

function renderElement(element: SceneElement, layout: Layout, state: FrameState): string {
  const opacity = opacityOf(element.id, state);
  if (opacity === 0) return "";
  const rect = layout.nodes[element.id]!;
  const highlight = state.highlighted.get(element.id) ?? 0;
  const marked = state.marked.get(element.id) ?? 0;
  const note = noteLines(element, rect.width);
  const label =
    note.length > 0
      ? labelWithNote(element, rect, note)
      : lines([element.label], center(rect).x, center(rect).y + 12, LABEL_SIZE, 700, COLORS.ink, "middle");
  return (
    `<g opacity="${num(opacity)}">` +
    shape(element, rect, COLORS.node, COLORS.line, 3) +
    (highlight > 0
      ? `<g opacity="${num(highlight)}">${shape(element, rect, COLORS.highlightFill, COLORS.highlight, 6)}</g>`
      : "") +
    `${label}${marked > 0 ? explainedMark(rect, marked) : ""}</g>`
  );
}

function shape(element: SceneElement, rect: Rect, fill: string, stroke: string, strokeWidth: number): string {
  const { x, y, width, height } = rect;
  const paint = `fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"`;
  switch (element.kind) {
    case "database": {
      const rx = width / 2;
      const ry = 16;
      const top = y + ry;
      const bottom = y + height - ry;
      return (
        `<path d="M${x} ${top}A${rx} ${ry} 0 0 1 ${x + width} ${top}V${bottom}A${rx} ${ry} 0 0 1 ${x} ${bottom}Z" ${paint}/>` +
        `<path d="M${x} ${top}A${rx} ${ry} 0 0 0 ${x + width} ${top}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}"/>`
      );
    }
    case "queue": {
      const bars = [16, 30].flatMap((inset) => [x + inset, x + width - inset]);
      return (
        `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="6" ${paint}/>` +
        bars
          .map((bx) => `<path d="M${bx} ${y}V${y + height}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`)
          .join("")
      );
    }
    case "external":
      return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="14" ${paint} stroke-dasharray="14 9"/>`;
    case "area":
    case "component":
      return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="14" ${paint}/>`;
  }
}

/** The points of an arrow, from the border of one node to the border of the other. */
export function edgePath(relation: Relation, layout: Pick<Layout, "nodes" | "edges">): Point[] {
  const from = layout.nodes[relation.from]!;
  const to = layout.nodes[relation.to]!;
  const { bends } = layout.edges[relation.id]!;
  return [border(from, bends[0] ?? center(to), 6), ...bends, border(to, bends.at(-1) ?? center(from), 8)];
}

/** The point after a share of the path length, from 0 to 1. */
function pointAt(path: Point[], share: number): Point {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y));
  let rest = share * lengths.reduce((sum, length) => sum + length, 0);
  for (const [i, length] of lengths.entries()) {
    if (rest <= length && length > 0) {
      const [a, b] = [path[i]!, path[i + 1]!];
      return { x: a.x + ((b.x - a.x) * rest) / length, y: a.y + ((b.y - a.y) * rest) / length };
    }
    rest -= length;
  }
  return path.at(-1)!;
}

function renderRelation(relation: Relation, scene: Scene, layout: Layout, state: FrameState): string {
  // A relation appears with its two elements, unless the scene shows it explicitly.
  const explicit = scene.scenes.some((s) => s.actions.some((a) => a.type === "show" && a.targets.includes(relation.id)));
  const own = explicit ? opacityOf(relation.id, state) : 1 - (state.dimmed.get(relation.id) ?? 0) * (1 - DIMMED_OPACITY);
  const opacity = own * Math.min(opacityOf(relation.from, state), opacityOf(relation.to, state));
  if (opacity === 0) return "";

  const path = edgePath(relation, layout);
  const flowing = state.flows.has(relation.id);
  const failed = state.failed.get(relation.id) ?? 0;
  const highlight = (state.highlighted.get(relation.id) ?? 0) * (1 - failed);
  const label = layout.edges[relation.id]!.label;
  const draw = (color: string, width: number, dashed = false) =>
    arrow(path, color, width, dashed) +
    (relation.label
      ? `<g stroke="${COLORS.background}" stroke-width="12" stroke-linejoin="round" paint-order="stroke">` +
        `${lines([relation.label], label.x, label.y + 9, 26, 400, color, "middle")}</g>`
      : "");
  return (
    `<g opacity="${num(opacity)}">` +
    (flowing ? draw(COLORS.flow, 6) : failed < 1 ? `<g opacity="${num(1 - failed)}">${draw(COLORS.line, 3)}</g>` : "") +
    (failed > 0 ? `<g opacity="${num(failed)}">${draw(COLORS.failed, 6, true)}${failureMark(path, label)}</g>` : "") +
    (highlight > 0 && !flowing ? `<g opacity="${num(highlight)}">${draw(COLORS.highlight, 6)}</g>` : "") +
    "</g>"
  );
}

/** Cross on the arrow, away from the label, so that a failure does not rely on colour alone. */
function failureMark(path: Point[], label: Point): string {
  const distance = (p: Point) => Math.hypot(p.x - label.x, p.y - label.y);
  const [late, early] = [pointAt(path, 0.78), pointAt(path, 0.22)];
  const { x, y } = distance(early) > distance(late) + 1 ? early : late;
  const arm = 8;
  return (
    `<circle cx="${num(x)}" cy="${num(y)}" r="20" fill="${COLORS.failed}" stroke="#ffffff" stroke-width="4"/>` +
    `<path d="M${num(x - arm)} ${num(y - arm)}L${num(x + arm)} ${num(y + arm)}M${num(x + arm)} ${num(y - arm)}L${num(x - arm)} ${num(y + arm)}" ` +
    `stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>`
  );
}

function arrow(path: Point[], color: string, width: number, dashed: boolean): string {
  const end = path.at(-1)!;
  const { x: ux, y: uy } = direction(path.at(-2)!, end);
  const length = 22;
  const half = 11;
  const base = { x: end.x - ux * length, y: end.y - uy * length };
  const head = [
    end,
    { x: base.x - uy * half, y: base.y + ux * half },
    { x: base.x + uy * half, y: base.y - ux * half },
  ];
  return (
    `<path d="M${[...path.slice(0, -1), base].map(pt).join("L")}" fill="none" stroke-linejoin="round" ` +
    `stroke="${color}" stroke-width="${width}"${dashed ? ' stroke-dasharray="14 9"' : ""}/>` +
    `<polygon points="${head.map(pt).join(" ")}" fill="${color}"/>`
  );
}

function renderFlowDot(relation: Relation, layout: Layout, state: FrameState): string {
  const progress = state.flows.get(relation.id);
  if (progress === undefined) return "";
  const { x, y } = pointAt(edgePath(relation, layout), progress);
  return `<circle cx="${num(x)}" cy="${num(y)}" r="15" fill="${COLORS.flow}" stroke="#ffffff" stroke-width="4"/>`;
}

interface TextBlock {
  lines: string[];
  size: number;
  weight: FontWeight;
  color: string;
}

const CALLOUT_PADDING = 28;
const LINE_HEIGHT = 1.35;
const BLOCK_GAP = 16;

function calloutBlocks(action: TextAction | DecisionAction, width: number): TextBlock[] {
  const block = (text: string, size: number, weight: FontWeight, color: string): TextBlock => ({
    lines: wrap(text, width - 2 * CALLOUT_PADDING, size, weight),
    size,
    weight,
    color,
  });
  return action.type === "text"
    ? [block(action.text, 32, 400, COLORS.calloutText)]
    : [
        block("Decision", 24, 700, COLORS.calloutMuted),
        block(action.choice, 34, 700, COLORS.calloutText),
        block(`Instead of: ${action.alternative}`, 28, 400, COLORS.calloutMuted),
        block(`Why: ${action.reason}`, 28, 400, COLORS.calloutText),
      ];
}

/** Height of a text box with the given width. */
export function calloutHeight(action: TextAction | DecisionAction, width: number): number {
  const blocks = calloutBlocks(action, width);
  const textHeight = blocks.reduce((sum, b) => sum + b.lines.length * b.size * LINE_HEIGHT, 0);
  return textHeight + (blocks.length - 1) * BLOCK_GAP + 2 * CALLOUT_PADDING;
}

function renderCallout(action: TextAction | DecisionAction, opacity: number, layout: Layout): string {
  const slot = action.anchor === undefined ? layout.defaultCallout : layout.callouts[action.anchor]!;
  const rect = { ...slot, height: calloutHeight(action, slot.width) };
  let y = rect.y + CALLOUT_PADDING;
  const text = calloutBlocks(action, slot.width).map((b) => {
    const svg = lines(b.lines, rect.x + CALLOUT_PADDING, y + b.size, b.size, b.weight, b.color, "start");
    y += b.lines.length * b.size * LINE_HEIGHT + BLOCK_GAP;
    return svg;
  });
  return (
    `<g opacity="${num(opacity)}">` +
    (action.anchor === undefined ? "" : pointer(rect, layout.nodes[action.anchor]!)) +
    `<rect x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${num(rect.height)}" rx="14" fill="${COLORS.callout}"/>` +
    `${text.join("")}</g>`
  );
}

/** Triangle from the text box to the element it explains. */
function pointer(box: Rect, node: Rect): string {
  const tip = border(node, center(box), 10);
  const base = border(box, center(node), -20);
  const { x: ux, y: uy } = direction(base, tip);
  const half = 18;
  const points = [tip, { x: base.x - uy * half, y: base.y + ux * half }, { x: base.x + uy * half, y: base.y - ux * half }];
  return `<polygon points="${points.map(pt).join(" ")}" fill="${COLORS.callout}"/>`;
}

function lines(
  content: string[],
  x: number,
  y: number,
  size: number,
  weight: FontWeight,
  color: string,
  anchor: "start" | "middle",
): string {
  return content
    .map(
      (line, i) =>
        `<text x="${num(x)}" y="${num(y + i * size * LINE_HEIGHT)}" font-size="${size}" font-weight="${weight}" ` +
        `fill="${color}" text-anchor="${anchor}">${escapeXml(line)}</text>`,
    )
    .join("");
}

function center(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

function direction(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length };
}

/** Where the line from the centre of `rect` towards `target` crosses the border, moved outwards by `gap`. */
function border(rect: Rect, target: Point, gap: number): Point {
  const c = center(rect);
  const d = direction(c, target);
  const distance = Math.min(
    d.x === 0 ? Infinity : rect.width / 2 / Math.abs(d.x),
    d.y === 0 ? Infinity : rect.height / 2 / Math.abs(d.y),
  );
  return { x: c.x + d.x * (distance + gap), y: c.y + d.y * (distance + gap) };
}

/** Rounds to two decimals, to keep the SVG short and stable. */
export function num(value: number): string {
  return String(Math.round(value * 100) / 100);
}

function pt(point: Point): string {
  return `${num(point.x)},${num(point.y)}`;
}
