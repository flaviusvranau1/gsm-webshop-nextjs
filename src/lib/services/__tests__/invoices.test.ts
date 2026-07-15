import { beforeEach, describe, expect, it, vi } from "vitest";

/** ensureInvoiceForOrder: issue-once semantics with a mocked db (demo provider). */

const findUnique = vi.fn();
const update = vi.fn();
vi.mock("@/lib/db", () => ({
  db: {
    order: {
      findUnique: (...a: unknown[]) => findUnique(...a),
      update: (...a: unknown[]) => update(...a),
    },
  },
}));

import { ensureInvoiceForOrder } from "../invoices";

const baseOrder = {
  id: "o1",
  code: "GSM-ABC123",
  email: "c@example.com",
  firstName: "Ana",
  lastName: "Ionescu",
  billingType: "PF",
  companyName: "",
  companyCui: "",
  companyRegCom: "",
  companyAddress: "",
  shipStreet: "Str. X 1",
  shipCity: "Bistrița",
  shipCounty: "BN",
  discountBani: 0,
  couponCode: "",
  shippingBani: 1990,
  codFeeBani: 0,
  invoiceSeries: null,
  invoiceNumber: null,
  invoiceUrl: null,
  items: [{ titleSnapshot: "Husă", variantSnapshot: "", quantity: 1, unitPriceBani: 4900 }],
};

describe("ensureInvoiceForOrder", () => {
  beforeEach(() => {
    findUnique.mockReset();
    update.mockReset();
  });

  it("issues once and persists series/number/url (demo provider)", async () => {
    findUnique.mockResolvedValue(baseOrder);
    update.mockResolvedValue({});

    const issued = await ensureInvoiceForOrder("o1");

    expect(issued).toMatchObject({ series: "DEMO", number: "GSM-ABC123" });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0].data).toMatchObject({
      invoiceSeries: "DEMO",
      invoiceNumber: "GSM-ABC123",
    });
  });

  it("is idempotent: an already-invoiced order is returned, never re-issued", async () => {
    findUnique.mockResolvedValue({
      ...baseOrder,
      invoiceSeries: "FCT",
      invoiceNumber: "0042",
      invoiceUrl: "https://www.oblio.eu/x",
    });

    const issued = await ensureInvoiceForOrder("o1");

    expect(issued).toEqual({ series: "FCT", number: "0042", url: "https://www.oblio.eu/x" });
    expect(update).not.toHaveBeenCalled();
  });

  it("returns null for a missing order", async () => {
    findUnique.mockResolvedValue(null);
    expect(await ensureInvoiceForOrder("nope")).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });
});
