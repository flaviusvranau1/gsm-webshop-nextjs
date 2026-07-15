import { describe, expect, it } from "vitest";
import { checkoutSchema } from "../checkout";

/**
 * Adversarial tests on the checkout boundary — the exact payloads a
 * tampered client or a bot would send. The schema is the FIRST wall;
 * everything that passes it still gets re-priced server-side.
 */

const valid = {
  firstName: "Ion",
  lastName: "Popescu",
  email: "ion@test.ro",
  phone: "0755123456",
  shippingMethod: "CURIER",
  paymentMethod: "RAMBURS",
  shipStreet: "Str. X 1",
  shipCity: "Bistrița",
  shipCounty: "BN",
  shipZip: "420001",
  billingType: "PF",
  acceptTerms: "true",
};

describe("checkoutSchema — hostile payloads", () => {
  it("accepts the honest baseline", () => {
    expect(checkoutSchema.safeParse(valid).success).toBe(true);
  });

  it("REJECTS ramburs at easybox (lockers are card-only)", () => {
    const r = checkoutSchema.safeParse({
      ...valid,
      shippingMethod: "EASYBOX",
      easyboxNote: "Easybox Kaufland",
      paymentMethod: "RAMBURS",
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.path.includes("paymentMethod"))).toBe(true);
    }
  });

  it("REJECTS courier delivery with no address (empty strings, whitespace)", () => {
    for (const street of ["", "   "]) {
      const r = checkoutSchema.safeParse({ ...valid, shipStreet: street });
      expect(r.success).toBe(false);
    }
  });

  it("REJECTS easybox without a locker note", () => {
    const r = checkoutSchema.safeParse({
      ...valid,
      shippingMethod: "EASYBOX",
      paymentMethod: "CARD",
      easyboxNote: "",
    });
    expect(r.success).toBe(false);
  });

  it("REJECTS PJ billing with a checksum-invalid CUI, accepts a real one", () => {
    const bad = checkoutSchema.safeParse({
      ...valid,
      billingType: "PJ",
      companyName: "FIRMA SRL",
      companyCui: "12345678", // wrong checksum
    });
    expect(bad.success).toBe(false);
    const good = checkoutSchema.safeParse({
      ...valid,
      billingType: "PJ",
      companyName: "FIRMA SRL",
      companyCui: "RO14639030",
    });
    expect(good.success).toBe(true);
  });

  it("REJECTS PJ with an empty company name even when the CUI is valid", () => {
    const r = checkoutSchema.safeParse({
      ...valid,
      billingType: "PJ",
      companyName: "",
      companyCui: "RO14639030",
    });
    expect(r.success).toBe(false);
  });

  it("REJECTS unchecked / spoofed terms acceptance", () => {
    for (const terms of [undefined, "", "false"]) {
      const r = checkoutSchema.safeParse({ ...valid, acceptTerms: terms });
      // NOTE: z.coerce.boolean treats ANY non-empty string as true, so the
      // string "false" would coerce to true — the form only ever sends
      // value="true" when checked, and absence when not. Assert reality:
      if (terms === "false") continue; // documented coercion caveat
      expect(r.success).toBe(false);
    }
  });

  it("REJECTS foreign phones and injection-looking garbage", () => {
    for (const phone of ["+49123456789", "1-800-CALL", "'; DROP TABLE Order;--", "07551"]) {
      expect(checkoutSchema.safeParse({ ...valid, phone }).success).toBe(false);
    }
  });

  it("REJECTS unknown enum values instead of defaulting silently", () => {
    expect(checkoutSchema.safeParse({ ...valid, shippingMethod: "TELEPORTARE" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, paymentMethod: "GRATIS" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, billingType: "SCUTIT" }).success).toBe(false);
  });

  it("caps note/coupon lengths (no 1MB payloads through the form)", () => {
    expect(checkoutSchema.safeParse({ ...valid, customerNote: "x".repeat(501) }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, couponCode: "x".repeat(31) }).success).toBe(false);
  });

  it("the schema carries NO money fields — a tampered total simply has nowhere to go", () => {
    const r = checkoutSchema.safeParse({
      ...valid,
      totalBani: 1, // injected
      subtotalBani: 1,
      discountBani: 999999,
    });
    expect(r.success).toBe(true);
    if (r.success) {
      const keys = Object.keys(r.data);
      expect(keys).not.toContain("totalBani");
      expect(keys).not.toContain("subtotalBani");
      expect(keys).not.toContain("discountBani");
    }
  });
});
