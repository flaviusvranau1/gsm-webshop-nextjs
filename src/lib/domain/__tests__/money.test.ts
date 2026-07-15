import { describe, expect, it } from "vitest";
import {
  assertBani,
  formatBani,
  monthlyInstallmentBani,
  netFromGross,
  omnibusReferencePrice,
  vatFromGross,
} from "../money";

describe("assertBani", () => {
  it("accepts non-negative integers", () => {
    expect(() => assertBani(0)).not.toThrow();
    expect(() => assertBani(199900)).not.toThrow();
  });
  it("rejects floats, negatives and NaN", () => {
    expect(() => assertBani(10.5)).toThrow();
    expect(() => assertBani(-1)).toThrow();
    expect(() => assertBani(NaN)).toThrow();
  });
});

describe("VAT split (21% RO, VAT-inclusive prices)", () => {
  it("net + vat always reconstructs the gross exactly", () => {
    for (const gross of [1, 99, 100, 12100, 199900, 349999, 1]) {
      expect(netFromGross(gross) + vatFromGross(gross)).toBe(gross);
    }
  });
  it("computes known values", () => {
    // 121.00 lei gross at 21% -> 100.00 net + 21.00 VAT
    expect(netFromGross(12100)).toBe(10000);
    expect(vatFromGross(12100)).toBe(2100);
  });
});

describe("monthlyInstallmentBani", () => {
  it("12 rates always cover the full price (rounded up)", () => {
    for (const price of [100000, 199900, 384900, 519999, 1]) {
      const rate = monthlyInstallmentBani(price, 12);
      expect(rate * 12).toBeGreaterThanOrEqual(price);
      expect((rate - 1) * 12).toBeLessThan(price);
    }
  });
  it("rejects invalid months", () => {
    expect(() => monthlyInstallmentBani(100000, 0)).toThrow();
    expect(() => monthlyInstallmentBani(100000, -3)).toThrow();
  });
});

describe("formatBani", () => {
  it("formats in ro-RO with two decimals", () => {
    const s = formatBani(123456);
    expect(s).toContain("1.234,56");
  });
});

describe("omnibusReferencePrice", () => {
  const d = (iso: string) => new Date(iso);
  it("returns null with no history", () => {
    expect(omnibusReferencePrice([], d("2026-07-01"))).toBeNull();
  });
  it("returns the lowest price active within the 30-day window", () => {
    const history = [
      { priceBani: 200000, from: d("2026-01-01") },
      { priceBani: 180000, from: d("2026-06-20") }, // in window, lowest
      { priceBani: 210000, from: d("2026-06-28") },
    ];
    expect(omnibusReferencePrice(history, d("2026-07-01"))).toBe(180000);
  });
  it("includes the price already active when the window opened", () => {
    const history = [
      { priceBani: 150000, from: d("2026-01-01") }, // active at window start
      { priceBani: 220000, from: d("2026-06-25") },
    ];
    expect(omnibusReferencePrice(history, d("2026-07-01"))).toBe(150000);
  });
  it("ignores future price entries", () => {
    const history = [
      { priceBani: 100000, from: d("2026-08-01") }, // future
      { priceBani: 190000, from: d("2026-06-15") },
    ];
    expect(omnibusReferencePrice(history, d("2026-07-01"))).toBe(190000);
  });
});
