/**
 * Invoicing seam — demo invoice page locally, Oblio + e-Factura live.
 * Issuing happens ONCE per order (idempotent via the order code) when the
 * shop confirms it; the app talks only to this interface.
 */

export interface InvoiceOrderItem {
  titleSnapshot: string;
  variantSnapshot: string;
  quantity: number;
  /** Gross (VAT-included) unit price, integer bani. */
  unitPriceBani: number;
}

export interface InvoiceOrder {
  code: string;
  email: string;
  firstName: string;
  lastName: string;
  billingType: string; // PF | PJ
  companyName: string;
  companyCui: string;
  companyRegCom: string;
  companyAddress: string;
  shipStreet: string;
  shipCity: string;
  shipCounty: string;
  discountBani: number;
  couponCode: string;
  shippingBani: number;
  codFeeBani: number;
  items: InvoiceOrderItem[];
}

export interface IssuedInvoice {
  series: string;
  number: string;
  /** Where the document can be viewed (local page in demo, Oblio PDF live). */
  url: string;
}

export interface InvoicingProvider {
  readonly isDemo: boolean;
  /** Issue the fiscal invoice for an order. Never call twice per order —
   *  idempotency is enforced one level up (ensureInvoiceForOrder). */
  issueInvoice(order: InvoiceOrder): Promise<IssuedInvoice>;
  /** Push an issued invoice to ANAF e-Factura (SPV). Demo: simulated. */
  sendToSpv(invoice: { series: string; number: string }): Promise<{ sent: boolean; message: string }>;
}
