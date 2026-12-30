import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import type { Node } from "web-tree-sitter";
import { listFiles } from "./files.ts";
import type { EdgeKind, Extractor, ModelEdge, ModelNode, NodeKind } from "./model.ts";
import { Pyright, type Location, type Position } from "./pyright.ts";
import { withSyntaxTree } from "./python-syntax.ts";

interface PythonFile {
  /** Relative to the project, with forward slashes. Also the ID of the file in the model. */
  path: string;
  absolute: string;
  code: string;
}

/** A name in the code whose declaration makes an edge. */
interface Reference {
  from: string;
  name: Node;
  kind: EdgeKind;
  /** ID of the target if the syntax alone already tells it. */
  to?: string;
}

/**
 * Reads the Python files next to a pyproject.toml and below. The syntax comes from tree-sitter,
 * and Pyright finds out which declaration a name refers to. The code is never run.
 *
 * Calls are attributed as in the TypeScript extractor. Whatever Pyright cannot resolve, for example
 * a call on a parameter without a type, is left out.
 */
export const extractPython: Extractor = async (projectFile) => {
  const configFile = resolve(projectFile);
  if (!existsSync(configFile)) throw new Error(`Project file not found: ${configFile}`);
  // Pyright answers with real paths, so links and Windows short names must be resolved first.
  const root = realpathSync.native(dirname(configFile));
  const files = listFiles(root, ".py").map((path): PythonFile => {
    const absolute = join(root, path);
    return { path, absolute, code: readFileSync(absolute, "utf8").replace(/^\uFEFF/, "") };
  });
  if (files.length === 0) throw new Error(`The project ${configFile} contains no Python files`);

  const declarations = new Declarations(root);
  for (const file of files) await withSyntaxTree(file.code, (tree) => declarations.collect(file.path, tree));

  const edges = new Edges();
  const pyright = await Pyright.start(root);
  try {
    for (const file of files) {
      pyright.open(file.absolute, file.code);
      await withSyntaxTree(file.code, async (tree) => {
        const targetsOf = async ({ name, to }: Reference): Promise<(ModelNode | undefined)[]> => {
          if (to !== undefined) return [declarations.get(to)];
          const locations = await pyright.definitions(file.absolute, positionOf(name));
          return locations.map((location) => declarations.at(location));
        };
        const references = referencesIn(file.path, tree, declarations);
        const targets = await Promise.all(references.map(targetsOf));
        references.forEach((reference, i) => {
          for (const target of targets[i]!) if (target) edges.add(reference, target, declarations);
        });
      });
      pyright.close(file.absolute);
    }
  } finally {
    pyright.stop();
  }
  return { formatVersion: "0.1", language: "python", nodes: declarations.nodes, edges: edges.sorted() };
};

/** Independent of the locale, so that the output is the same on every machine. */
function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function positionOf(node: Node): Position {
  return { line: node.startPosition.row, character: node.startPosition.column };
}

function children(node: Node): Node[] {
  return node.namedChildren.filter((child) => child !== null);
}

/** First pass: all declarations that become nodes of the model. */
class Declarations {
  readonly nodes: ModelNode[] = [];
  private readonly root: string;
  private readonly byId = new Map<string, ModelNode>();
  private readonly byPosition = new Map<string, ModelNode>();

  constructor(root: string) {
    this.root = root;
  }

  private key(path: string, { line, character }: Position): string {
    return `${process.platform === "win32" ? path.toLowerCase() : path}|${line}|${character}`;
  }

  /** The node whose name stands at this position in the syntax tree. */
  named(path: string, name: Node | null): ModelNode | undefined {
    return name ? this.byPosition.get(this.key(path, positionOf(name))) : undefined;
  }

  get(id: string): ModelNode | undefined {
    return this.byId.get(id);
  }

  /** The node declared at a location from Pyright. Undefined outside the project and for variables. */
  at({ path, start, end }: Location): ModelNode | undefined {
    const file = relative(this.root, path).replaceAll("\\", "/");
    // Pyright describes a module by an empty range at its start.
    const isModule = start.line === end.line && start.character === end.character;
    return this.byPosition.get(isModule ? this.key(file, { line: -1, character: -1 }) : this.key(file, start));
  }

  collect(path: string, tree: Node): void {
    const add = (position: Position, line: number, kind: NodeKind, name: string, parent?: string): string => {
      const id = parent === undefined ? path : parent === path ? `${path}#${name}` : `${parent}.${name}`;
      let node = this.byId.get(id);
      // Overloads, getter/setter pairs and alternative definitions share one node.
      if (!node) {
        node = { id, kind, name, file: path, line, ...(parent && { parent }) };
        this.byId.set(id, node);
        this.nodes.push(node);
      }
      this.byPosition.set(this.key(path, position), node);
      return id;
    };
    const addNamed = (name: Node, kind: NodeKind, scope: string) =>
      add(positionOf(name), name.startPosition.row + 1, kind, name.text, scope);
    const fileId = add({ line: -1, character: -1 }, 1, "file", path);

    const visit = (node: Node, scope: string): void => {
      const callable = scope === fileId ? "function" : "method";
      switch (node.type) {
        case "class_definition": {
          const id = addNamed(node.childForFieldName("name")!, isProtocol(node) ? "interface" : "class", scope);
          visitAll(node.childForFieldName("body"), id);
          break;
        }
        case "function_definition":
          // Declarations inside functions are details of their surroundings, not nodes.
          addNamed(node.childForFieldName("name")!, callable, scope);
          break;
        case "assignment": {
          const name = node.childForFieldName("left");
          const isLambda = node.childForFieldName("right")?.type === "lambda";
          if (isLambda && name?.type === "identifier") addNamed(name, callable, scope);
          break;
        }
        // These do not start a new scope, for example in "if TYPE_CHECKING:" or "try: ... except ImportError:".
        case "decorated_definition":
        case "expression_statement":
        case "block":
        case "if_statement":
        case "elif_clause":
        case "else_clause":
        case "try_statement":
        case "except_clause":
        case "finally_clause":
        case "with_statement":
          visitAll(node, scope);
          break;
      }
    };
    const visitAll = (node: Node | null, scope: string): void => {
      for (const child of node ? children(node) : []) visit(child, scope);
    };
    visitAll(tree, fileId);
  }
}

/** `Protocol`, `typing.Protocol` or `Protocol[T]` as a base class. */
function isProtocol(definition: Node): boolean {
  return basesOf(definition).some((base) => nameIn(base)?.text === "Protocol");
}

function basesOf(definition: Node): Node[] {
  const list = definition.childForFieldName("superclasses");
  return list ? children(list).filter((base) => base.type !== "keyword_argument" && base.type !== "comment") : [];
}

/** The name that decides what an expression refers to: `c` for `a.b.c` and for `a.b.c[T]`. */
function nameIn(expression: Node | null): Node | undefined {
  switch (expression?.type) {
    case "identifier":
      return expression;
    case "attribute":
      return expression.childForFieldName("attribute") ?? undefined;
    case "subscript":
      return nameIn(expression.childForFieldName("value"));
    default:
      return undefined;
  }
}

/** Second pass: all names in a file that can refer to another declaration. */
function referencesIn(path: string, tree: Node, declarations: Declarations): Reference[] {
  const references: Reference[] = [];
  const add = (from: string, name: Node | null | undefined, kind: EdgeKind): void => {
    if (name) references.push({ from, name, kind });
  };

  /** `from . import a` also runs the __init__.py of the package. Pyright does not resolve the dots. */
  const addOwnPackage = (statement: Node): void => {
    const module = statement.childForFieldName("module_name");
    if (module?.type !== "relative_import" || module.lastNamedChild?.type === "dotted_name") return;
    const dots = module.text.replace(/[^.]/g, "").length;
    const folders = path.split("/").slice(0, -1);
    if (dots > folders.length) return;
    const to = [...folders.slice(0, folders.length - dots + 1), "__init__.py"].join("/");
    if (to !== path) references.push({ from: path, name: module, kind: "imports", to });
  };

  const visit = (node: Node, owner: string): void => {
    let scope = owner;
    switch (node.type) {
      case "class_definition":
      case "function_definition":
        scope = declarations.named(path, node.childForFieldName("name"))?.id ?? owner;
        if (node.type === "class_definition") for (const base of basesOf(node)) add(scope, nameIn(base), "extends");
        break;
      case "assignment":
        if (node.childForFieldName("right")?.type === "lambda") {
          scope = declarations.named(path, node.childForFieldName("left"))?.id ?? owner;
        }
        break;
      case "call": {
        const called = node.childForFieldName("function");
        // In `handlers[0]()` the called value is an entry of the list, not the list.
        if (called?.type !== "subscript") add(owner, nameIn(called), "calls");
        break;
      }
      case "import_statement":
      case "import_from_statement":
        for (const name of importedNames(node)) add(path, name, "imports");
        addOwnPackage(node);
        return;
    }
    for (const child of children(node)) visit(child, scope);
  };
  visit(tree, path);
  return references;
}

/**
 * The last part of every dotted name. In `from a.b import c` both `b` and `c` can be modules;
 * Edges.add() drops those that are not.
 */
function importedNames(statement: Node): (Node | null)[] {
  return children(statement).map((child) => {
    const name = child.type === "aliased_import" ? child.childForFieldName("name") : child;
    const dotted = name?.type === "relative_import" ? name.lastNamedChild : name;
    return dotted?.type === "dotted_name" ? dotted.lastNamedChild : null;
  });
}

class Edges {
  private readonly edges = new Map<string, ModelEdge>();

  sorted(): ModelEdge[] {
    return [...this.edges.values()].sort(
      (a, b) => compare(a.from, b.from) || compare(a.to, b.to) || compare(a.kind, b.kind),
    );
  }

  add({ from, name, kind }: Reference, target: ModelNode, declarations: Declarations): void {
    let to = target;
    let actualKind = kind;
    if (kind === "imports") {
      if (target.kind !== "file") return;
    } else if (target.kind === "file") {
      return;
    } else if (kind === "calls") {
      // Python has no `new`: calling a class creates an object. Pyright may answer with the constructor.
      if (target.name === "__init__" && name.text !== "__init__") to = declarations.get(target.parent!) ?? target;
      if (to.kind === "class" || to.kind === "interface") actualKind = "creates";
    }
    const key = `${from}|${to.id}|${actualKind}`;
    const edge = this.edges.get(key) ?? { from, to: to.id, kind: actualKind, lines: [] };
    const line = name.startPosition.row + 1;
    if (!edge.lines.includes(line)) edge.lines.push(line);
    this.edges.set(key, edge);
  }
}
