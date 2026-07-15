"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkoutSchema } from "@/lib/domain/checkout";
import { normalizeCui } from "@/lib/domain/validators";
import { getAnafProvider } from "@/lib/anaf";
import { getPaymentProvider } from "@/lib/payments";
import { getCartToken } from "@/lib/services/cart";
import { captureCardPayment, placeOrder, PlaceOrderError } from "@/lib/services/orders";
import { sendAdminNewOrderNotification, sendOrderConfirmation } from "@/lib/services/emails";
import { db } from "@/lib/db";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";

export interface CheckoutActionState {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

export async function placeOrderAction(
  _prev: CheckoutActionState,
  formData: FormData,
): Promise<CheckoutActionState> {
  try {
    await rateLimit("place-order", 5);
  } catch (e) {
    if (e instanceof RateLimitError) return { ok: false, error: e.message };
  }
  const raw = Object.fromEntries(formData.entries());
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { ok: false, error: "Verifică câmpurile marcate.", fieldErrors };
  }

  const cartToken = await getCartToken();
  if (!cartToken) return { ok: false, error: "Coșul tău a expirat. Adaugă produsele din nou." };

  let orderCode: string;
  let orderTotal: number;
  let orderEmail: string;
  // Billing extras the real gateway needs (demo ignores them).
  let orderBilling: {
    firstName: string;
    lastName: string;
    phone: string;
    city: string;
    county: string;
    zip: string;
  };
  try {
    const { getSession } = await import("@/lib/auth/session");
    const session = await getSession();
    const order = await placeOrder(cartToken, parsed.data, undefined, session?.uid ?? null);
    orderCode = order.code;
    orderTotal = order.totalBani;
    orderEmail = order.email;
    orderBilling = {
      firstName: order.firstName,
      lastName: order.lastName,
      phone: order.phone,
      city: order.shipCity,
      county: order.shipCounty,
      zip: order.shipZip,
    };

    // Emails are best-effort, OUTSIDE the money transaction: a failed
    // email must never roll back a placed order.
    const items = await db.orderItem.findMany({ where: { orderId: order.id } });
    const forEmail = { ...order, items };
    try {
      await sendOrderConfirmation(forEmail);
      await sendAdminNewOrderNotification(forEmail);
    } catch (err) {
      console.error("[checkout] email send failed:", err);
    }
  } catch (err) {
    if (err instanceof PlaceOrderError) return { ok: false, error: err.message };
    console.error("[checkout] placeOrder failed:", err);
    return { ok: false, error: "A apărut o eroare. Încearcă din nou." };
  }

  revalidatePath("/cos");

  if (parsed.data.paymentMethod === "CARD") {
    // The order is already committed; a gateway that fails to start must
    // land the customer on their order (with a notice), never on a crash
    // page. redirect() throws NEXT_REDIRECT, so it stays OUTSIDE the try.
    let payUrl: string | null = null;
    try {
      payUrl = (
        await getPaymentProvider().startPayment({
          code: orderCode,
          totalBani: orderTotal,
          email: orderEmail,
          ...orderBilling,
        })
      ).redirectUrl;
    } catch (err) {
      console.error("[checkout] startPayment failed:", err);
      redirect(`/comanda/${orderCode}?email=${encodeURIComponent(orderEmail)}&plata=start-failed`);
    }
    if (payUrl) redirect(payUrl);
  }
  redirect(`/comanda/${orderCode}?email=${encodeURIComponent(orderEmail)}`);
}

/** Simulated card gateway outcome (demo provider only). */
export async function demoPayAction(formData: FormData): Promise<void> {
  // Hard demo guard: with real Netopia keys this action is dead — money
  // truth then comes only from the verified IPN webhook.
  if (!getPaymentProvider().isDemo) redirect("/");
  const code = String(formData.get("code") ?? "");
  const outcome = formData.get("outcome") === "success" ? "success" : "failure";
  if (!code) redirect("/");

  // Resolve the order (and its email) server-side — never trust the form.
  const order = await db.order.findUnique({ where: { code } });
  if (!order) redirect("/");

  const res = await captureCardPayment(code, outcome);
  // Paid = fiscal obligation: issue the invoice now (idempotent — the
  // admin CONFIRMATA path coexists; card orders auto-confirm on capture).
  if (outcome === "success" && res.changed) {
    try {
      const { ensureInvoiceForOrder } = await import("@/lib/services/invoices");
      await ensureInvoiceForOrder(order.id);
    } catch (err) {
      console.error("[checkout] invoice issuing failed:", err);
    }
  }
  // Failed payment → automatic recovery email with a retry link.
  if (outcome === "failure" && res.changed) {
    try {
      const { sendPaymentRecoveryEmail } = await import("@/lib/services/emails");
      await sendPaymentRecoveryEmail(order);
    } catch (err) {
      console.error("[checkout] recovery email failed:", err);
    }
  }
  redirect(`/comanda/${encodeURIComponent(code)}?email=${encodeURIComponent(order.email)}&plata=${outcome}`);
}

export interface CouponCheckState {
  status: "idle" | "valid" | "invalid";
  code?: string;
  discountBani?: number;
  message?: string;
}

/** Coupon preview: evaluated against the SERVER-side cart subtotal. */
export async function checkCouponAction(
  _prev: CouponCheckState,
  formData: FormData,
): Promise<CouponCheckState> {
  try {
    await rateLimit("coupon-check", 10);
  } catch {
    return { status: "invalid", message: "Prea multe încercări. Așteaptă un minut." };
  }
  const { normalizeCouponCode, evaluateCoupon } = await import("@/lib/domain/coupon");
  const { getCartSummary } = await import("@/lib/services/cart");
  const code = normalizeCouponCode(String(formData.get("couponCode") ?? ""));
  if (!code) return { status: "idle" };
  const summary = await getCartSummary();
  const coupon = await db.coupon.findUnique({ where: { code } });
  const verdict = evaluateCoupon(coupon, summary.subtotalBani);
  if (!verdict.ok) return { status: "invalid", message: verdict.reason };
  return { status: "valid", code, discountBani: verdict.discountBani };
}

export interface CuiLookupState {
  status: "idle" | "found" | "not_found" | "invalid";
  name?: string;
  regCom?: string;
  address?: string;
}

export async function lookupCuiAction(
  _prev: CuiLookupState,
  formData: FormData,
): Promise<CuiLookupState> {
  try {
    await rateLimit("cui-lookup", 10);
  } catch {
    return { status: "invalid" };
  }
  const cui = normalizeCui(String(formData.get("companyCui") ?? ""));
  if (!/^\d{2,10}$/.test(cui)) return { status: "invalid" };
  const result = await getAnafProvider().lookupCui(cui);
  if (!result.found) return { status: "not_found" };
  return { status: "found", name: result.name, regCom: result.regCom, address: result.address };
}
