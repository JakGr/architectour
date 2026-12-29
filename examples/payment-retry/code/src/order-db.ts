import { randomUUID } from "node:crypto";
import { JsonFile } from "./json-file.ts";

export type PaymentStatus = "pending" | "paid";

interface OrderRecord {
  idempotencyKey: string;
  status: PaymentStatus;
}

export class OrderDb {
  private readonly file: JsonFile<Record<string, OrderRecord>>;

  constructor(path: string) {
    this.file = new JsonFile(path, {});
  }

  /** Returns the key of the order. The first call creates and stores it. */
  idempotencyKeyFor(orderId: string): string {
    const orders = this.file.read();
    const existing = orders[orderId];
    if (existing) return existing.idempotencyKey;
    const idempotencyKey = randomUUID();
    this.file.write({ ...orders, [orderId]: { idempotencyKey, status: "pending" } });
    return idempotencyKey;
  }

  markPaid(orderId: string): void {
    const orders = this.file.read();
    const order = orders[orderId];
    if (!order) throw new Error(`Unknown order "${orderId}"`);
    this.file.write({ ...orders, [orderId]: { ...order, status: "paid" } });
  }

  statusOf(orderId: string): PaymentStatus | undefined {
    return this.file.read()[orderId]?.status;
  }
}
