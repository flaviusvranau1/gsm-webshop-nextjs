import { describe, expect, it } from "vitest";
import { evaluateCoupon, normalizeCouponCode, type CouponRules } from "../coupon";

const base: CouponRules = {
  code: "TEST10",
  type: "PROCENT",
  value: 10,
  minSubtotalBani: 0,
  maxUses: null,
  usedCount: 0,
  expiresAt: null,
  active: true,
};

describe("evaluateCoupon", () => {
  it("computes percentage discounts (floored to whole bani)", () => {
    const v = evaluateCoupon(base, 199900);
    expect(v).toEqual({ ok: true, discountBani: 19990 });
  });

  it("computes fixed-amount discounts, capped at the subtotal", () => {
    const fixed: CouponRules = { ...base, type: "SUMA_FIXA", value: 5000 };
    expect(evaluateCoupon(fixed, 199900)).toEqual({ ok: true, discountBani: 5000 });
    expect(evaluateCoupon(fixed, 3000)).toEqual({ ok: true, discountBani: 3000 });
  });

  it("rejects inactive, expired, exhausted and below-minimum coupons", () => {
    expect(evaluateCoupon({ ...base, active: false }, 10000).ok).toBe(false);
    expect(
      evaluateCoupon({ ...base, expiresAt: new Date("2020-01-01") }, 10000, new Date("2026-01-01")).ok,
    ).toBe(false);
    expect(evaluateCoupon({ ...base, maxUses: 5, usedCount: 5 }, 10000).ok).toBe(false);
    expect(evaluateCoupon({ ...base, minSubtotalBani: 50000 }, 10000).ok).toBe(false);
    expect(evaluateCoupon(null, 10000).ok).toBe(false);
  });

  it("rejects misconfigured coupons (percent out of range, unknown type)", () => {
    expect(evaluateCoupon({ ...base, value: 95 }, 10000).ok).toBe(false);
    expect(evaluateCoupon({ ...base, value: 0 }, 10000).ok).toBe(false);
    expect(evaluateCoupon({ ...base, type: "GRATIS" }, 10000).ok).toBe(false);
  });

  it("still allows use exactly at the limit boundary", () => {
    expect(evaluateCoupon({ ...base, maxUses: 5, usedCount: 4 }, 10000).ok).toBe(true);
    expect(evaluateCoupon({ ...base, minSubtotalBani: 10000 }, 10000).ok).toBe(true);
  });
});

describe("normalizeCouponCode", () => {
  it("uppercases and strips whitespace", () => {
    expect(normalizeCouponCode("  black friday10 ")).toBe("BLACKFRIDAY10");
  });
});
