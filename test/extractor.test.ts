import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sceneJson from "../examples/payment-retry/scenes/payment-retry.json";
import type { EdgeKind, SystemModel } from "../src/extractor/model.ts";
import { extractTypeScript } from "../src/extractor/typescript.ts";

const SAMPLE = "examples/payment-retry/code";
const FIXTURE = "test/fixtures/extractor";

function edgesOf(model: SystemModel, kind: EdgeKind): string[] {
  return model.edges.filter((e) => e.kind === kind).map((e) => `${e.from} -> ${e.to}`);
}

describe("payment retry sample", async () => {
  const model = await extractTypeScript(`${SAMPLE}/tsconfig.json`);

  it("contains every component of the scene at the right place", () => {
    const components: Record<string, string> = {
      checkout: "src/checkout.ts#Checkout",
      payment: "src/payment-service.ts#PaymentService",
      orders: "src/order-db.ts#OrderDb",
      queue: "src/retry-queue.ts#RetryQueue",
      worker: "src/retry-worker.ts#RetryWorker",
      provider: "src/payment-provider.ts#PaymentProvider",
    };
    expect(Object.keys(components).sort()).toEqual(sceneJson.elements.map((e) => e.id).sort());
    for (const id of Object.values(components)) {
      const node = model.nodes.find((n) => n.id === id);
      expect(node, id).toBeDefined();
      const line = readFileSync(join(SAMPLE, node!.file), "utf8").split(/\r?\n/)[node!.line - 1];
      expect(line).toMatch(new RegExp(`^export (class|interface) ${node!.name}\\b`));
    }
  });

  it("contains the call behind every relation of the scene", () => {
    const calls = edgesOf(model, "calls");
    expect(calls).toContain("src/checkout.ts#Checkout.placeOrder -> src/payment-service.ts#PaymentService.pay");
    expect(calls).toContain("src/payment-service.ts#PaymentService.pay -> src/order-db.ts#OrderDb.idempotencyKeyFor");
    expect(calls).toContain("src/payment-service.ts#PaymentService.pay -> src/payment-provider.ts#PaymentProvider.charge");
    expect(calls).toContain("src/payment-service.ts#PaymentService.pay -> src/retry-queue.ts#RetryQueue.enqueue");
    expect(calls).toContain("src/retry-worker.ts#RetryWorker.processNext -> src/payment-service.ts#PaymentService.pay");
    // The scene shows the queue delivering to the worker. In the code the worker asks the queue.
    expect(calls).toContain("src/retry-worker.ts#RetryWorker.processNext -> src/retry-queue.ts#RetryQueue.peek");
  });

  it("only has edges between existing nodes and unique IDs", () => {
    const ids = new Set(model.nodes.map((n) => n.id));
    expect(ids.size).toBe(model.nodes.length);
    for (const edge of model.edges) expect(ids.has(edge.from) && ids.has(edge.to), JSON.stringify(edge)).toBe(true);
    for (const node of model.nodes) if (node.parent) expect(ids.has(node.parent)).toBe(true);
  });

  it("returns the same model every time", async () => {
    expect(await extractTypeScript(`${SAMPLE}/tsconfig.json`)).toEqual(model);
  });
});

describe("TypeScript syntax", async () => {
  const model = await extractTypeScript(`${FIXTURE}/tsconfig.json`);

  it("merges overloads and accessors, and skips local functions", () => {
    expect(model.nodes.map((n) => `${n.kind} ${n.id}:${n.line}`)).toEqual([
      "file index.ts:1",
      "file plugin.ts:1",
      "type plugin.ts#Plugin:1",
      "method plugin.ts#Plugin.run:3",
      "class plugin.ts#Host:8",
      "method plugin.ts#Host.constructor:10",
      "method plugin.ts#Host.start:13",
      "class plugin.ts#Logger:17",
      "method plugin.ts#Logger.run:19",
      "file shapes.ts:1",
      "interface shapes.ts#Shape:1",
      "method shapes.ts#Shape.area:2",
      "class shapes.ts#Base:4",
      "method shapes.ts#Base.area:5",
      "method shapes.ts#Base.label:6",
      "class shapes.ts#default:11",
      "method shapes.ts#default.area:12",
      "function shapes.ts#describe:14",
      "function shapes.ts#square:20",
    ]);
  });

  it("follows renamed, default, namespace and re-exported names", () => {
    expect(edgesOf(model, "calls")).toEqual([
      "index.ts -> shapes.ts#describe",
      "index.ts -> shapes.ts#square",
      "plugin.ts#Host.start -> plugin.ts#Plugin.run",
      "shapes.ts#Base.label -> shapes.ts#describe",
      "shapes.ts#default.area -> shapes.ts#square",
      "shapes.ts#describe -> shapes.ts#Shape.area",
    ]);
    expect(model.edges.find((e) => e.from === "index.ts" && e.to === "shapes.ts#describe")?.lines).toEqual([6, 7]);
    expect(edgesOf(model, "creates")).toEqual(["index.ts -> shapes.ts#default"]);
    expect(edgesOf(model, "imports")).toEqual(["index.ts -> index.ts", "index.ts -> shapes.ts"]);
  });

  it("finds inheritance", () => {
    expect(edgesOf(model, "implements")).toEqual([
      "plugin.ts#Logger -> plugin.ts#Plugin",
      "shapes.ts#Base -> shapes.ts#Shape",
    ]);
    expect(edgesOf(model, "extends")).toEqual(["shapes.ts#default -> shapes.ts#Base"]);
  });
});

it("reports a missing project file", async () => {
  await expect(extractTypeScript("nowhere/tsconfig.json")).rejects.toThrow(/Project file not found/);
});
