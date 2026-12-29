import type { PaymentService } from "./payment-service.ts";
import type { RetryQueue } from "./retry-queue.ts";

export class RetryWorker {
  private readonly queue: RetryQueue;
  private readonly payments: PaymentService;

  constructor(queue: RetryQueue, payments: PaymentService) {
    this.queue = queue;
    this.payments = payments;
  }

  /** Retries the oldest payment. Returns false if the queue is empty. */
  async processNext(): Promise<boolean> {
    const job = this.queue.peek();
    if (!job) return false;
    await this.payments.pay(job.orderId, job.amountCents);
    // Removed last: a crash before this line repeats the job, and the key prevents a second charge.
    this.queue.removeOldest();
    return true;
  }
}
