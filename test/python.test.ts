import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadChecked } from "../src/checker/load.ts";
import { checkSources } from "../src/checker/sources.ts";
import { draftScene } from "../src/drafter/draft.ts";
import { extract, findProjectFile } from "../src/extractor/extract.ts";
import type { EdgeKind, SystemModel } from "../src/extractor/model.ts";
import { commentsOfPython } from "../src/extractor/python-syntax.ts";
import type { Scene } from "../src/renderer/types.ts";

const EXAMPLE = "examples/payment-retry-python";
const SCENE = `${EXAMPLE}/scenes/payment-retry.json`;

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "python-test-"));
});
afterEach(() => rmSync(folder, { recursive: true }));

function write(files: Record<string, string>): void {
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
}

/** The model of a project with these files. */
function modelOf(files: Record<string, string>): Promise<SystemModel> {
  write({ "pyproject.toml": "", ...files });
  return extract(join(folder, "pyproject.toml"));
}

function edgesOf(model: SystemModel, kind: EdgeKind): string[] {
  return model.edges.filter((e) => e.kind === kind).map((e) => `${e.from} -> ${e.to}`);
}

describe("Python syntax", async () => {
  const model = await extract("test/fixtures/python/pyproject.toml");

  it("finds declarations, merges overloads and properties, and skips local functions", () => {
    expect(model.language).toBe("python");
    expect(model.nodes.map((n) => `${n.kind} ${n.id}:${n.line}`)).toEqual([
      "file shop/__init__.py:1",
      "file shop/orders.py:1",
      "class shop/orders.py#OrderService:6",
      "method shop/orders.py#OrderService.__init__:7",
      "method shop/orders.py#OrderService.load:12",
      "method shop/orders.py#OrderService.reload:21",
      "method shop/orders.py#OrderService.create:25",
      "function shop/orders.py#fallback:33",
      "file shop/pricing/__init__.py:1",
      "file shop/pricing/rules.py:1",
      "function shop/pricing/rules.py#logged:12",
      "class shop/pricing/rules.py#PriceRule:16",
      "method shop/pricing/rules.py#PriceRule.apply:18",
      "file shop/shapes.py:1",
      "interface shop/shapes.py#Shape:5",
      "method shop/shapes.py#Shape.area:7",
      "class shop/shapes.py#Base:10",
      "method shop/shapes.py#Base.__init__:11",
      "method shop/shapes.py#Base.area:14",
      "method shop/shapes.py#Base.label:17",
      "method shop/shapes.py#Base.title:21",
      "class shop/shapes.py#Square:29",
      "class shop/shapes.py#Square.Options:30",
      "method shop/shapes.py#Square.Options.scale:31",
      "method shop/shapes.py#Square.__init__:34",
      "method shop/shapes.py#Square.area:38",
      "function shop/shapes.py#describe:43",
      "function shop/shapes.py#square:52",
      "function shop/shapes.py#double:59",
    ]);
  });

  it("follows attributes, inheritance and re-exported names, and leaves out unknown targets", () => {
    expect(edgesOf(model, "calls")).toEqual([
      "shop/orders.py -> shop/orders.py#OrderService.create",
      "shop/orders.py#OrderService.load -> shop/pricing/rules.py#PriceRule.apply",
      "shop/orders.py#OrderService.load -> shop/shapes.py#Base.label",
      "shop/orders.py#OrderService.load -> shop/shapes.py#describe",
      "shop/orders.py#OrderService.reload -> shop/orders.py#OrderService.load",
      "shop/orders.py#fallback -> shop/orders.py#OrderService.create",
      "shop/pricing/rules.py#PriceRule.apply -> shop/orders.py#OrderService.reload",
      "shop/pricing/rules.py#PriceRule.apply -> shop/shapes.py#Shape.area",
      "shop/pricing/rules.py#PriceRule.apply -> shop/shapes.py#double",
      "shop/shapes.py#Base.label -> shop/shapes.py#describe",
      "shop/shapes.py#Square.__init__ -> shop/shapes.py#Base.__init__",
      "shop/shapes.py#Square.area -> shop/shapes.py#square",
    ]);
  });

  it("finds created objects, base classes and imports", () => {
    expect(edgesOf(model, "creates")).toEqual([
      "shop/orders.py#OrderService.create -> shop/pricing/rules.py#PriceRule",
      "shop/orders.py#OrderService.load -> shop/shapes.py#Square",
    ]);
    expect(edgesOf(model, "extends")).toEqual(["shop/shapes.py#Square -> shop/shapes.py#Base"]);
    expect(edgesOf(model, "imports")).toEqual([
      "shop/__init__.py -> shop/shapes.py",
      "shop/orders.py -> shop/__init__.py",
      "shop/orders.py -> shop/pricing/rules.py",
      "shop/pricing/rules.py -> shop/__init__.py",
      "shop/pricing/rules.py -> shop/orders.py",
      "shop/pricing/rules.py -> shop/shapes.py",
    ]);
    const imports = model.edges.find((e) => e.from === "shop/orders.py" && e.to === "shop/pricing/rules.py");
    expect(imports?.lines).toEqual([1, 3]);
  });

  it("returns the same model every time", async () => {
    expect(await extract("test/fixtures/python/pyproject.toml")).toEqual(model);
  });
});

describe("Python projects", () => {
  it("supports a src folder, and reads files with a BOM and Windows line endings", async () => {
    const model = await modelOf({
      "src/app/a.py": "\uFEFFfrom app.b import run\r\n\r\ndef start():\r\n    run()\r\n",
      "src/app/b.py": "def run(): ...\r\n",
    });
    expect(edgesOf(model, "calls")).toEqual(["src/app/a.py#start -> src/app/b.py#run"]);
  });

  it("ignores installed packages and hidden folders", async () => {
    const model = await modelOf({
      "main.py": "",
      "env/pyvenv.cfg": "",
      "env/Lib/site-packages/x.py": "",
      ".hidden/x.py": "",
      "node_modules/x/x.py": "",
      "__pycache__/x.py": "",
    });
    expect(model.nodes.map((n) => n.id)).toEqual(["main.py"]);
  });

  it("reports missing project files and projects without code", async () => {
    await expect(extract("nowhere/pyproject.toml")).rejects.toThrow(/Project file not found/);
    await expect(modelOf({})).rejects.toThrow(/no Python files/);
  });
});

it("chooses the language by the project file", async () => {
  expect(() => findProjectFile(folder)).toThrow(/There is no tsconfig.json or pyproject.toml/);
  write({ "pyproject.toml": "" });
  expect(findProjectFile(folder)).toBe("pyproject.toml");
  write({ "tsconfig.json": "{}" });
  expect(() => findProjectFile(folder)).toThrow(/Only one language/);
  await expect(extract("setup.py")).rejects.toThrow(/Unknown project file/);
});

describe("payment retry in Python", () => {
  it("passes the check, and fails with a clear message after a class was renamed", async () => {
    cpSync(EXAMPLE, folder, { recursive: true });
    const scene = join(folder, "scenes/payment-retry.json");
    await expect(loadChecked(scene)).resolves.toBeDefined();

    const shop = join(folder, "code/shop");
    for (const name of readdirSync(shop)) {
      writeFileSync(join(shop, name), readFileSync(join(shop, name), "utf8").replaceAll("RetryWorker", "RetryRunner"));
    }
    await expect(loadChecked(scene)).rejects.toThrow(
      'Element "worker": "shop/retry_worker.py#RetryWorker" is not in the code; ' +
        "the file contains shop/retry_worker.py#RetryRunner",
    );
  });

  it("can be drafted", async () => {
    const { code, ...answer } = JSON.parse(readFileSync(SCENE, "utf8")) as Scene;
    let prompt = "";
    const scene = await draftScene(EXAMPLE, undefined, async (_, text) => {
      prompt = text;
      return answer;
    });
    expect(code).toBe("code/pyproject.toml");
    expect(scene.code).toBe(code);
    expect(prompt).toContain('<file path="code/shop/checkout.py">');
  });
});

describe("Python quotes", () => {
  it("come from comments and docstrings, not from other strings", async () => {
    const comments = await commentsOfPython(
      [
        '"""Module text."""',
        "class A:",
        "    # Before the docstring",
        "    '''Class text.'''",
        '    name = "Some value"',
        "    def f(self):",
        '        r"""Function text."""',
        '        "Second string"',
        '        return "# no comment"',
        "    def g(self):",
        '        f"""Computed {self}"""',
      ].join("\n"),
    );
    expect(comments.split("\n")).toEqual(["# Before the docstring", "Module text.", "Class text.", "Function text."]);
  });

  it("may span several lines", async () => {
    write({ "a.py": "# One reason is that the\n# work takes too long.\nx = 'This is only a normal string value'\n" });
    const problems = (quote: string) => {
      const action = { at: 0, type: "decision", choice: "", alternative: "", reason: "", source: { file: "a.py", quote } };
      return checkSources({ scenes: [{ id: "s", duration: 1, actions: [action] }] } as unknown as Scene, folder, true);
    };
    expect(await problems("One reason is that the work takes too long.")).toEqual([]);
    expect(await problems("One reason is that the\n# work takes too long.")).toEqual([]);
    expect((await problems("This is only a normal string value"))[0]).toMatch(/not in a comment/);
  });
});
