export interface ChargeRequest {
  amountCents: number;
  /** The provider charges at most once per key. */
  idempotencyKey: string;
}

/** The external payment provider. */
export interface PaymentProvider {
  /** Throws a ProviderTimeout if there is no answer. The customer may have been charged anyway. */
  charge(request: ChargeRequest): Promise<void>;
}

export class ProviderTimeout extends Error {}
