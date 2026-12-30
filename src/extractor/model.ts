export type NodeKind = "file" | "class" | "interface" | "type" | "function" | "method";
export type EdgeKind = "imports" | "calls" | "creates" | "extends" | "implements";

export interface ModelNode {
  /** "path/file.ts", "path/file.ts#Name" or "path/file.ts#Class.method". */
  id: string;
  kind: NodeKind;
  name: string;
  /** Path relative to the folder of the project file, with forward slashes. */
  file: string;
  /** Counted from 1. */
  line: number;
  /** ID of the file or class that contains this node. Files have none. */
  parent?: string;
}

export interface ModelEdge {
  from: string;
  to: string;
  kind: EdgeKind;
  /** Lines in the file of `from` where the relation appears. */
  lines: number[];
}

/** The facts read from the code. Contains nothing that a person or an LLM has written. */
export interface SystemModel {
  formatVersion: string;
  language: string;
  nodes: ModelNode[];
  edges: ModelEdge[];
}

/** Every extractor implements this, so the technology behind it can be replaced. */
export type Extractor = (projectFile: string) => Promise<SystemModel>;
