import type { InvoicingProvider } from "./types";

/**
 * Demo invoicing: the order's own /factura page IS the demo invoice, so
 * "issuing" just names it. Series DEMO makes it unmistakable that no
 * fiscal document exists yet.
 */
export const demoInvoicingProvider: InvoicingProvider = {
  isDemo: true,
  async issueInvoice(order) {
    return {
      series: "DEMO",
      number: order.code,
      url: `/factura/${encodeURIComponent(order.code)}?email=${encodeURIComponent(order.email)}`,
    };
  },
  async sendToSpv() {
    return { sent: true, message: "(demo) e-Factura simulată — nimic trimis la ANAF" };
  },
};
