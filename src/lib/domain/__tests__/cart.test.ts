import { describe, expect, it } from "vitest";
import { computeCartTotals, DEFAULT_SHIPPING_CONFIG } from "../cart";

const phone = { unitPriceBani: 199900, quantity: 1 }; // 1.999 lei
const case_ = { unitPriceBani: 4900, quantity: 2 }; // 2 x 49 lei

describe("computeCartTotals", () => {
  it("sums line items into the subtotal", () => {
    const t = computeCartTotals([phone, case_], "RIDICARE_MAGAZIN", "CARD");
    expect(t.subtotalBani).toBe(199900 + 9800);
  });

  it("pickup in store is always free, even under the threshold", () => {
    const t = computeCartTotals([case_], "RIDICARE_MAGAZIN", "RAMBURS");
    expect(t.shippingBani).toBe(0);
    expect(t.codFeeBani).toBe(0);
    expect(t.totalBani).toBe(9800);
  });

  it("charges courier fee under the free-shipping threshold", () => {
    const t = computeCartTotals([case_], "CURIER", "CARD");
    expect(t.shippingBani).toBe(DEFAULT_SHIPPING_CONFIG.courierBani);
  });

  it("gives free shipping at/above the threshold", () => {
    const t = computeCartTotals([phone], "CURIER", "CARD");
    expect(t.shippingBani).toBe(0);
  });

  it("adds the ramburs fee only for courier + cash on delivery", () => {
    const cod = computeCartTotals([case_], "CURIER", "RAMBURS");
    expect(cod.codFeeBani).toBe(DEFAULT_SHIPPING_CONFIG.codFeeBani);
    const card = computeCartTotals([case_], "CURIER", "CARD");
    expect(card.codFeeBani).toBe(0);
    // easybox lockers are card-only territory: no COD fee
    const box = computeCartTotals([case_], "EASYBOX", "RAMBURS");
    expect(box.codFeeBani).toBe(0);
  });

  it("total = subtotal + shipping + cod fee", () => {
    const t = computeCartTotals([case_], "CURIER", "RAMBURS");
    expect(t.totalBani).toBe(t.subtotalBani + t.shippingBani + t.codFeeBani);
  });

  it("rejects tampered values: float prices, zero/negative quantities", () => {
    expect(() =>
      computeCartTotals([{ unitPriceBani: 99.99, quantity: 1 }], "CURIER", "CARD"),
    ).toThrow();
    expect(() =>
      computeCartTotals([{ unitPriceBani: 9900, quantity: 0 }], "CURIER", "CARD"),
    ).toThrow();
    expect(() =>
      computeCartTotals([{ unitPriceBani: 9900, quantity: -3 }], "CURIER", "CARD"),
    ).toThrow();
    expect(() =>
      computeCartTotals([{ unitPriceBani: -9900, quantity: 1 }], "CURIER", "CARD"),
    ).toThrow();
  });

  it("handles an empty cart (subtotal 0, still charges shipping if chosen)", () => {
    const t = computeCartTotals([], "CURIER", "CARD");
    expect(t.subtotalBani).toBe(0);
    expect(t.shippingBani).toBe(DEFAULT_SHIPPING_CONFIG.courierBani);
  });
});
