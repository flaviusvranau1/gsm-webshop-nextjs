/**
 * Payment provider seam. The app talks ONLY to this interface;
 * the factory (index.ts) decides demo vs Netopia based on env keys.
 */
export interface PaymentStart {
  /** Where to send the customer to pay; null = nothing to do (e.g. ramburs). */
  redirectUrl: string | null;
}

export interface PaymentStartOrder {
  code: string;
  /** Amount comes from the ORDER (DB), never the client. */
  totalBani: number;
  email: string;
  // Billing extras for gateways that require them (Netopia does).
  // Optional — the demo provider ignores them.
  firstName?: string;
  lastName?: string;
  phone?: string;
  city?: string;
  county?: string;
  zip?: string;
}

export interface PaymentProvider {
  readonly name: string;
  readonly isDemo: boolean;
  /** Begin a card payment for an order. */
  startPayment(order: PaymentStartOrder): Promise<PaymentStart>;
}
