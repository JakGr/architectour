import type { OrderDb, PaymentStatus } from "./order-db.ts";
import { ProviderTimeout, type PaymentProvider } from "./payment-provider.ts";
import type { RetryQueue } from "./retry-queue.ts";

export class PaymentService {
  private readonly orders: OrderDb;
  private readonly provider: PaymentProvider;
  private readonly queue: RetryQueue;

  constructor(orders: OrderDb, provider: PaymentProvider, queue: RetryQueue) {
    this.orders = orders;
    this.provider = provider;
    this.queue = queue;
  }

  /** Used for the first attempt and for every retry. A timeout puts the attempt into the queue. */
  async pay(orderId: string, amountCents: number): Promise<PaymentStatus> {
    // Stored before the charge, so that a retry after a crash uses the same key.
    const idempotencyKey = this.orders.idempotencyKeyFor(orderId);
    try {
      await this.provider.charge({ amountCents, idempotencyKey });
    } catch (error) {
      if (!(error instanceof ProviderTimeout)) throw error;
      this.queue.enqueue({ orderId, amountCents });
      return "pending";
    }
    this.orders.markPaid(orderId);
    return "paid";
  }
}
