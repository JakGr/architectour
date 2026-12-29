import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Checkout } from "../src/checkout.ts";
import { OrderDb } from "../src/order-db.ts";
import { ProviderTimeout, type ChargeRequest, type PaymentProvider } from "../src/payment-provider.ts";
import { PaymentService } from "../src/payment-service.ts";
import { RetryQueue } from "../src/retry-queue.ts";
import { RetryWorker } from "../src/retry-worker.ts";

/** Charges once per key. The first `lostAnswers` calls charge, but time out. */
class FakeProvider implements PaymentProvider {
  readonly charges = new Map<string, number>();
  lostAnswers = 0;
  error: Error | undefined;

  async charge({ amountCents, idempotencyKey }: ChargeRequest): Promise<void> {
    if (this.error) throw this.error;
    if (!this.charges.has(idempotencyKey)) this.charges.set(idempotencyKey, amountCents);
    if (this.lostAnswers-- > 0) throw new ProviderTimeout();
  }
}

let folder: string;
let provider: FakeProvider;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "payment-retry-test-"));
  provider = new FakeProvider();
});
afterEach(() => rmSync(folder, { recursive: true }));

/** Builds everything anew from the files, like after a restart. */
function start() {
  const orders = new OrderDb(join(folder, "orders.json"));
  const queue = new RetryQueue(join(folder, "queue.json"));
  const payments = new PaymentService(orders, provider, queue);
  return { orders, queue, checkout: new Checkout(payments), worker: new RetryWorker(queue, payments) };
}

it("pays at once if the provider answers", async () => {
  const { checkout, orders, worker } = start();
  expect(await checkout.placeOrder("a", 100)).toBe("Payment received.");
  expect(orders.statusOf("a")).toBe("paid");
  expect(await worker.processNext()).toBe(false);
});

it("retries after a timeout without charging twice", async () => {
  provider.lostAnswers = 2;
  const { checkout, orders, queue, worker } = start();
  expect(await checkout.placeOrder("a", 100)).toBe("We are still processing your payment.");
  await worker.processNext();
  expect(orders.statusOf("a")).toBe("pending");
  await worker.processNext();
  expect(orders.statusOf("a")).toBe("paid");
  expect([...provider.charges.values()]).toEqual([100]);
  expect(queue.peek()).toBeUndefined();
});

it("continues retries after a restart", async () => {
  provider.lostAnswers = 1;
  await start().checkout.placeOrder("a", 100);
  const { orders, worker } = start();
  await worker.processNext();
  expect(orders.statusOf("a")).toBe("paid");
  expect(provider.charges.size).toBe(1);
});

it("uses a separate key per order", async () => {
  const { checkout } = start();
  await checkout.placeOrder("a", 100);
  await checkout.placeOrder("b", 200);
  expect([...provider.charges.values()]).toEqual([100, 200]);
});

it("does not retry other errors", async () => {
  provider.error = new Error("Card declined");
  const { checkout, queue } = start();
  await expect(checkout.placeOrder("a", 100)).rejects.toThrow("Card declined");
  expect(queue.peek()).toBeUndefined();
});
