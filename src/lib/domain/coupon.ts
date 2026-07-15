import { assertBani } from "./money";

/**
 * Pure coupon rules. The DB row is validated and priced HERE; the checkout
 * only ever sends the code — never an amount. Omnibus note: coupon
 * discounts are checkout-level, they don't touch displayed product prices,
 * so the 30-day reference rule is not affected.
 */

export const COUPON_TYPES = ["PROCENT", "SUMA_FIXA"] as const;
export type CouponType = (typeof COUPON_TYPES)[number];

export interface CouponRules {
  code: string;
  type: string;
  value: number;
  minSubtotalBani: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  active: boolean;
}

export type CouponVerdict =
  | { ok: true; discountBani: number }
  | { ok: false; reason: string };

export function evaluateCoupon(
  coupon: CouponRules | null,
  subtotalBani: number,
  now: Date = new Date(),
): CouponVerdict {
  assertBani(subtotalBani, "subtotalBani");
  if (!coupon || !coupon.active) return { ok: false, reason: "Cod invalid sau inactiv." };
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { ok: false, reason: "Codul a expirat." };
  }
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
    return { ok: false, reason: "Codul a atins numărul maxim de utilizări." };
  }
  if (subtotalBani < coupon.minSubtotalBani) {
    return {
      ok: false,
      reason: `Codul se aplică la comenzi de minimum ${(coupon.minSubtotalBani / 100).toFixed(0)} lei.`,
    };
  }

  let discount = 0;
  if (coupon.type === "PROCENT") {
    if (coupon.value < 1 || coupon.value > 90) return { ok: false, reason: "Cod configurat greșit." };
    discount = Math.floor((subtotalBani * coupon.value) / 100);
  } else if (coupon.type === "SUMA_FIXA") {
    discount = Math.min(coupon.value, subtotalBani);
  } else {
    return { ok: false, reason: "Cod configurat greșit." };
  }
  // The discount can never exceed the subtotal (shipping is never discounted).
  discount = Math.min(discount, subtotalBani);
  return { ok: true, discountBani: discount };
}

export function normalizeCouponCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}
