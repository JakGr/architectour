import { existsSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import {
  isArrowFunction,
  isCallExpression,
  isClassDeclaration,
  isConstructorDeclaration,
  isExportDeclaration,
  isFunctionDeclaration,
  isFunctionExpression,
  isFunctionTypeNode,
  isGetAccessorDeclaration,
  isImportDeclaration,
  isInterfaceDeclaration,
  isMethodDeclaration,
  isMethodSignatureDeclaration,
  isNewExpression,
  isPropertyAccessExpression,
  isPropertyDeclaration,
  isPropertySignatureDeclaration,
  isQualifiedName,
  isSetAccessorDeclaration,
  isTypeAliasDeclaration,
  isTypeLiteralNode,
  isTypeReferenceNode,
  isVariableDeclaration,
  SyntaxKind,
  type Node,
  type SourceFile,
} from "typescript/ast";
import { API, SymbolFlags, type Checker } from "typescript/sync";
import type { EdgeKind, Extractor, ModelEdge, ModelNode, NodeKind } from "./model.ts";

/**
 * Reads a TypeScript project with the compiler API, starting from its tsconfig.json.
 *
 * Calls are attributed to the closest named declaration around them; code outside of any belongs to
 * the file. Calls of function values, such as callbacks, have no fixed target and are left out.
 */
export const extractTypeScript: Extractor = async (projectFile) => {
  const configFile = resolve(projectFile).replaceAll("\\", "/");
  if (!existsSync(configFile)) throw new Error(`Project file not found: ${configFile}`);
  const root = dirname(configFile);

  const api = new API();
  try {
    const project = api.createSnapshot({ openProjects: [configFile] }).getConfiguredProject(configFile);
    if (!project) throw new Error(`Could not open the project ${configFile}`);
    const files = project.program
      .getSourceFileNames()
      .filter((name) => /\.[cm]?tsx?$/.test(name) && !/\.d\.[cm]?ts$/.test(name))
      .map((name) => ({ name, path: relative(root, name).replaceAll("\\", "/") }))
      .filter(({ path }) => !path.startsWith("../") && !path.split("/").includes("node_modules"))
      .sort((a, b) => compare(a.path, b.path))
      .map(({ name, path }) => ({ path, source: project.program.getSourceFile(name)! }));
    if (files.length === 0) throw new Error(`The project ${configFile} contains no TypeScript files`);

    const declarations = new Declarations();
    for (const { path, source } of files) declarations.collect(path, source);
    const edges = new Edges(declarations, project.checker);
    for (const { path, source } of files) edges.collect(path, source);

    return { formatVersion: "0.1", language: "typescript", nodes: declarations.nodes, edges: edges.sorted() };
  } finally {
    api.close();
  }
};

/** Independent of the locale, so that the output is the same on every machine. */
function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function lineOf(node: Node, source: SourceFile): number {
  return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}

/** First pass: all declarations that become nodes of the model. */
class Declarations {
  readonly nodes: ModelNode[] = [];
  private readonly ids = new Set<string>();
  private readonly byPosition = new Map<string, string>();

  private key(path: string, node: Node): string {
    return `${path.toLowerCase()}|${node.kind}|${node.pos}`;
  }

  /** ID of the model node that belongs to a declaration in the syntax tree. */
  idOf(sourcePath: string, node: Node): string | undefined {
    return this.byPosition.get(this.key(sourcePath, node));
  }

  collect(path: string, source: SourceFile): void {
    const add = (node: Node, kind: NodeKind, name: string, parent?: string): string => {
      const id = parent === undefined ? path : parent === path ? `${path}#${name}` : `${parent}.${name}`;
      this.byPosition.set(this.key(source.path, node), id);
      // Overloads, merged interfaces and getter/setter pairs share one node.
      if (!this.ids.has(id)) {
        this.ids.add(id);
        this.nodes.push({ id, kind, name, file: path, line: lineOf(node, source), ...(parent && { parent }) });
      }
      return id;
    };
    const fileId = add(source, "file", path);

    const visit = (node: Node, scope: string): void => {
      const addWithMembers = (kind: NodeKind, name: string, members: Iterable<Node>): void => {
        const id = add(node, kind, name, scope);
        for (const member of members) {
          const memberId = memberName(member, source);
          if (memberId) add(member, "method", memberId, id);
        }
      };
      if (isClassDeclaration(node)) {
        addWithMembers("class", node.name?.text ?? "default", node.members);
      } else if (isInterfaceDeclaration(node)) {
        addWithMembers("interface", node.name.text, node.members);
      } else if (isTypeAliasDeclaration(node)) {
        // Only object types can stand for a component. Unions and the like are details.
        if (isTypeLiteralNode(node.type)) addWithMembers("type", node.name.text, node.type.members);
      } else if (isFunctionDeclaration(node)) {
        add(node, "function", node.name?.text ?? "default", scope);
      } else if (isVariableDeclaration(node)) {
        if (isFunctionValue(node.initializer)) add(node, "function", node.name.getText(source), scope);
      } else if (node.kind === SyntaxKind.VariableStatement || node.kind === SyntaxKind.VariableDeclarationList) {
        node.forEachChild((child) => visit(child, scope));
      }
      // Declarations inside functions and blocks are details of their surroundings, not nodes.
    };
    source.forEachChild((node) => visit(node, fileId));
  }
}

function memberName(member: Node, source: SourceFile): string | undefined {
  if (isConstructorDeclaration(member)) return "constructor";
  if (
    isMethodDeclaration(member) ||
    isMethodSignatureDeclaration(member) ||
    isGetAccessorDeclaration(member) ||
    isSetAccessorDeclaration(member) ||
    (isPropertyDeclaration(member) && isFunctionValue(member.initializer)) ||
    (isPropertySignatureDeclaration(member) && member.type !== undefined && isFunctionTypeNode(member.type))
  ) {
    return member.name.getText(source);
  }
  return undefined;
}

function isFunctionValue(node: Node | undefined): boolean {
  return node !== undefined && (isArrowFunction(node) || isFunctionExpression(node));
}

/** Second pass: relations between the collected declarations. */
class Edges {
  private readonly edges = new Map<string, ModelEdge>();
  private readonly declarations: Declarations;
  private readonly checker: Checker;

  constructor(declarations: Declarations, checker: Checker) {
    this.declarations = declarations;
    this.checker = checker;
  }

  sorted(): ModelEdge[] {
    return [...this.edges.values()].sort(
      (a, b) => compare(a.from, b.from) || compare(a.to, b.to) || compare(a.kind, b.kind),
    );
  }

  collect(path: string, source: SourceFile): void {
    const add = (from: string, name: Node, kind: EdgeKind): void => {
      const to = this.targetOf(name);
      if (to === undefined) return;
      const key = `${from}|${to}|${kind}`;
      const edge = this.edges.get(key) ?? { from, to, kind, lines: [] };
      const line = lineOf(name, source);
      if (!edge.lines.includes(line)) edge.lines.push(line);
      this.edges.set(key, edge);
    };

    const visit = (node: Node, owner: string): void => {
      const scope = this.declarations.idOf(source.path, node) ?? owner;
      if ((isImportDeclaration(node) || isExportDeclaration(node)) && node.moduleSpecifier) {
        add(path, node.moduleSpecifier, "imports");
      } else if (isCallExpression(node)) {
        add(scope, calledName(node.expression), "calls");
      } else if (isNewExpression(node)) {
        add(scope, calledName(node.expression), "creates");
      } else if (isClassDeclaration(node) || isInterfaceDeclaration(node)) {
        for (const clause of node.heritageClauses ?? []) {
          const kind = clause.token === SyntaxKind.ImplementsKeyword ? "implements" : "extends";
          for (const type of clause.types) add(scope, isTypeReferenceNode(type) ? typeName(type.typeName) : calledName(type.expression), kind);
        }
      }
      node.forEachChild((child) => visit(child, scope));
    };
    visit(source, path);
  }

  /** The model node a name refers to. Undefined for libraries and anything else outside the project. */
  private targetOf(name: Node): string | undefined {
    let symbol = this.checker.getSymbolAtLocation(name);
    if (symbol && symbol.flags & SymbolFlags.Alias) symbol = this.checker.getAliasedSymbol(symbol);
    for (const handle of symbol?.declarations ?? []) {
      if (handle.path.includes("/node_modules/")) continue;
      const declaration = handle.resolve();
      const id = declaration && this.declarations.idOf(handle.path, declaration);
      if (id !== undefined) return id;
    }
    return undefined;
  }
}

/** For `a.b.c()` the name is `c`. */
function calledName(expression: Node): Node {
  return isPropertyAccessExpression(expression) ? expression.name : expression;
}

/** For the type `a.b.C` the name is `C`. */
function typeName(name: Node): Node {
  return isQualifiedName(name) ? name.right : name;
}
