import type { PaymentService } from "./payment-service.ts";

export class Checkout {
  private readonly payments: PaymentService;

  constructor(payments: PaymentService) {
    this.payments = payments;
  }

  /** Returns the message for the customer, without waiting for retries. */
  async placeOrder(orderId: string, amountCents: number): Promise<string> {
    const status = await this.payments.pay(orderId, amountCents);
    return status === "paid" ? "Payment received." : "We are still processing your payment.";
  }
}
