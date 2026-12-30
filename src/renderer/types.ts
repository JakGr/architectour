/** Scene files cannot use "area". It stands for a part of the codebase in an overview. */
export type ElementKind = "component" | "database" | "queue" | "external" | "area";

export interface SceneElement {
  id: string;
  label: string;
  kind: ElementKind;
  /** ID of the class, function or file in the system model. Only external elements may omit it. */
  ref?: string;
  /** Small text below the label. Only set by overview videos. */
  note?: string;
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

/** Marks elements as explained until the end of the video. Only set by overview videos. */
export interface MarkAction extends TimedAction {
  type: "mark";
  targets: string[];
}

export type Action = TargetAction | TextAction | DecisionAction | MarkAction;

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
  /** A labelled border around some elements. Only set by overview videos. */
  frame?: { label: string; elements: string[] };
}

/** A part of the codebase, shown as one box. */
export interface Area {
  id: string;
  label: string;
  /** What the area does, in a few words. */
  summary: string;
  /** Files, or folders with everything in them. Relative to the folder of the project file. */
  files: string[];
}

/** Needs at least one relation in the code between files of the two areas. */
export type AreaRelation = Pick<Relation, "id" | "from" | "to" | "label" | "reversed">;

/** A scene that opens inside the box of an area. */
export interface Feature extends Pick<Scene, "title" | "elements" | "relations" | "scenes"> {
  /** ID of the area where the feature starts. */
  area: string;
}

/** The content of an overview file: a video about a whole codebase, see ADR 0014. */
export interface Overview {
  formatVersion: string;
  title: string;
  /** Project file of the explained code. */
  code?: string;
  areas: Area[];
  relations: AreaRelation[];
  /** Explains the areas, before the first feature. */
  intro: SceneStep[];
  features: Feature[];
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
  /** With the left end of the baseline of its label. */
  frame?: Rect & { label: Point };
}
