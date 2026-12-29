// Demo: the provider charges the customer but its first answer gets lost.
// Run: node examples/payment-retry/code/src/main.ts
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Checkout } from "./checkout.ts";
import { OrderDb } from "./order-db.ts";
import { ProviderTimeout, type ChargeRequest, type PaymentProvider } from "./payment-provider.ts";
import { PaymentService } from "./payment-service.ts";
import { RetryQueue } from "./retry-queue.ts";
import { RetryWorker } from "./retry-worker.ts";

class DemoProvider implements PaymentProvider {
  readonly charges = new Map<string, number>();
  private calls = 0;

  async charge({ amountCents, idempotencyKey }: ChargeRequest): Promise<void> {
    this.charges.set(idempotencyKey, amountCents);
    this.calls++;
    if (this.calls === 1) throw new ProviderTimeout("No answer from the provider");
  }
}

const folder = mkdtempSync(join(tmpdir(), "payment-retry-"));
try {
  const orders = new OrderDb(join(folder, "orders.json"));
  const queue = new RetryQueue(join(folder, "queue.json"));
  const provider = new DemoProvider();
  const payments = new PaymentService(orders, provider, queue);

  console.log(await new Checkout(payments).placeOrder("order-1", 4999));
  await new RetryWorker(queue, payments).processNext();
  console.log(`Order: ${orders.statusOf("order-1")}, charges: ${provider.charges.size}`);
} finally {
  rmSync(folder, { recursive: true });
}
