export type ElementKind = "component" | "database" | "queue" | "external";

export interface SceneElement {
  id: string;
  label: string;
  kind: ElementKind;
  /** ID of the class, function or file in the system model. Only external elements may omit it. */
  ref?: string;
}

/** The relation in the system model that backs a relation of the scene. */
export interface RelationRef {
  from: string;
  to: string;
  /** Default: "calls". */
  kind?: string;
}

export interface Relation {
  id: string;
  from: string;
  to: string;
  label?: string;
  ref?: RelationRef;
  /** The code relation points the other way, for example a worker that asks a queue for jobs. */
  reversed?: boolean;
}

interface TimedAction {
  /** Seconds, relative to the start of the scene. */
  at: number;
}

export interface TargetAction extends TimedAction {
  type: "show" | "dim" | "highlight" | "flow" | "fail";
  targets: string[];
}

export interface TextAction extends TimedAction {
  type: "text";
  text: string;
  anchor?: string;
}

export interface DecisionAction extends TimedAction {
  type: "decision";
  choice: string;
  alternative: string;
  reason: string;
  anchor?: string;
  /** Where a person wrote down the reason. The quote is word for word. */
  source?: { file: string; quote: string };
}

export type Action = TargetAction | TextAction | DecisionAction;

export interface SceneStep {
  id: string;
  /** Seconds. */
  duration: number;
  actions: Action[];
}

/** The content of a scene file. Paths are relative to the example folder, the parent of "scenes". */
export interface Scene {
  formatVersion: string;
  title: string;
  /** Project file of the explained code. */
  code?: string;
  elements: SceneElement[];
  relations: Relation[];
  scenes: SceneStep[];
}

export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  width: number;
  height: number;
}

/** Top-left corner and width of a text box. The height follows from the text. */
export interface CalloutSlot extends Point {
  width: number;
}

/** Positions of everything a scene shows. All values are canvas units. */
export interface Layout {
  width: number;
  height: number;
  nodes: Record<string, Rect>;
  /** Per relation: where the arrow bends between its two elements, and the centre of its label. */
  edges: Record<string, { bends: Point[]; label: Point }>;
  /** Text box position per anchor element. */
  callouts: Record<string, CalloutSlot>;
  /** Position of texts without an anchor. */
  defaultCallout: CalloutSlot;
}
