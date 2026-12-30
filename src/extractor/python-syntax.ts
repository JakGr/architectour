import { createRequire } from "node:module";
import { Language, Parser, type Node } from "web-tree-sitter";

let parser: Promise<Parser> | undefined;

async function createParser(): Promise<Parser> {
  await Parser.init();
  const file = createRequire(import.meta.url).resolve("tree-sitter-python/tree-sitter-python.wasm");
  return new Parser().setLanguage(await Language.load(file));
}

/** Parses Python code and hands the root of the syntax tree to `use`. The tree is only valid until `use` is done. */
export async function withSyntaxTree<T>(code: string, use: (root: Node) => T | Promise<T>): Promise<T> {
  parser ??= createParser();
  const tree = (await parser).parse(code);
  if (!tree) throw new Error("The Python parser returned no result");
  try {
    return await use(tree.rootNode);
  } finally {
    tree.delete();
  }
}

/** The texts that a person wrote as an explanation: comments and docstrings, but no other strings. */
export function commentsOfPython(code: string): Promise<string> {
  return withSyntaxTree(code, (root) => {
    const scopes = root.descendantsOfType(["class_definition", "function_definition"]);
    const bodies = [root, ...scopes.map((scope) => scope?.childForFieldName("body"))];
    const docstrings = bodies.map((body) => (body ? docstringOf(body) : undefined));
    const comments = root.descendantsOfType("comment").map((comment) => comment?.text);
    return [...comments, ...docstrings].filter((text) => text !== undefined).join("\n");
  });
}

/** Only a plain string that is the first statement is a docstring. */
function docstringOf(body: Node): string | undefined {
  const first = body.namedChildren.find((child) => child?.type !== "comment");
  const string = first?.type === "expression_statement" ? first.firstNamedChild : undefined;
  if (string?.type !== "string" || first?.namedChildCount !== 1 || !/^[ru]?["']/i.test(string.text)) return undefined;
  return string.namedChildren.filter((part) => part?.type === "string_content").map((part) => part!.text).join("");
}
