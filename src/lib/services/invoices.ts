import { db } from "@/lib/db";
import { getInvoicingProvider } from "@/lib/invoicing";
import type { IssuedInvoice } from "@/lib/invoicing/types";

/**
 * Issue the fiscal invoice for an order exactly once (idempotent: the
 * stored invoiceNumber is the guard, plus Oblio's idempotencyKey as a
 * second net). Called best-effort on the CONFIRMATA transition — an
 * invoicing hiccup must never block order processing; re-confirming the
 * order (or a later call) retries cleanly.
 */
export async function ensureInvoiceForOrder(orderId: string): Promise<IssuedInvoice | null> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) return null;
  if (order.invoiceSeries && order.invoiceNumber && order.invoiceUrl) {
    return { series: order.invoiceSeries, number: order.invoiceNumber, url: order.invoiceUrl };
  }

  const provider = getInvoicingProvider();
  const issued = await provider.issueInvoice(order);
  await db.order.update({
    where: { id: order.id },
    data: {
      invoiceSeries: issued.series,
      invoiceNumber: issued.number,
      invoiceUrl: issued.url,
    },
  });

  // e-Factura is legally required B2C — send, but don't fail the flow;
  // the SPV status is visible in Oblio and rechecked at go-live smoke.
  if (!provider.isDemo) {
    try {
      await provider.sendToSpv(issued);
    } catch (err) {
      console.error(`[invoices] e-Factura SPV failed for ${order.code}:`, err);
    }
  }
  return issued;
}
