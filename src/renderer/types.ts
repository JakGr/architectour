export type ElementKind = "component" | "database" | "queue" | "external";

export interface SceneElement {
  id: string;
  label: string;
  kind: ElementKind;
}

export interface Relation {
  id: string;
  from: string;
  to: string;
  label?: string;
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
}

export type Action = TargetAction | TextAction | DecisionAction;

export interface SceneStep {
  id: string;
  /** Seconds. */
  duration: number;
  actions: Action[];
}

/** The content of a scene.json file. */
export interface Scene {
  formatVersion: string;
  title: string;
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

/** The content of a layout.json file. All values are canvas units. */
export interface Layout {
  width: number;
  height: number;
  nodes: Record<string, Rect>;
  /** Text box position per anchor element. */
  callouts: Record<string, CalloutSlot>;
  /** Position of texts without an anchor. */
  defaultCallout: CalloutSlot;
}
