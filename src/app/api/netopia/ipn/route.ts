import { NextResponse } from "next/server";
import {
  NETOPIA_FAILED_STATUSES,
  NETOPIA_PAID_STATUSES,
  verifyNetopiaIpn,
} from "@/lib/payments/real";
import { captureCardPayment } from "@/lib/services/orders";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Netopia IPN webhook — the ONLY source of truth for card money (the
 * browser redirect proves nothing). Mirrors what the demo gateway's
 * demoPayAction does: capture (atomic + idempotent in the service) →
 * invoice on success / recovery email on failure, both best-effort.
 * Unknown/intermediate statuses are acknowledged with 200 and ignored.
 */
export async function POST(req: Request): Promise<NextResponse> {
  if (!process.env.NETOPIA_API_KEY || !process.env.NETOPIA_POS_SIGNATURE) {
    return new NextResponse("payments provider inactive", { status: 503 });
  }

  const rawBody = await req.text();
  let notif;
  try {
    notif = await verifyNetopiaIpn(rawBody, req.headers.get("verification-token"));
  } catch (err) {
    console.error("[netopia-ipn] rejected notification:", err);
    return new NextResponse("verification failed", { status: 401 });
  }

  if (NETOPIA_PAID_STATUSES.has(notif.status)) {
    const res = await captureCardPayment(notif.orderID, "success");
    if (res.changed) {
      try {
        const order = await db.order.findUnique({ where: { code: notif.orderID } });
        if (order) {
          const { ensureInvoiceForOrder } = await import("@/lib/services/invoices");
          await ensureInvoiceForOrder(order.id);
        }
      } catch (err) {
        console.error("[netopia-ipn] invoice issuing failed:", err);
      }
    }
  } else if (NETOPIA_FAILED_STATUSES.has(notif.status)) {
    const res = await captureCardPayment(notif.orderID, "failure");
    if (res.changed) {
      try {
        const order = await db.order.findUnique({ where: { code: notif.orderID } });
        if (order) {
          const { sendPaymentRecoveryEmail } = await import("@/lib/services/emails");
          await sendPaymentRecoveryEmail(order);
        }
      } catch (err) {
        console.error("[netopia-ipn] recovery email failed:", err);
      }
    }
  } else {
    console.log(`[netopia-ipn] ${notif.orderID}: intermediate status ${notif.status}, ignored`);
  }

  return new NextResponse("ok", { status: 200 });
}
