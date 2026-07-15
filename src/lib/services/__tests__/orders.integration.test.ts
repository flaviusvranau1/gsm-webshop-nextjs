import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "../../../generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { placeOrder, captureCardPayment, transitionOrder, getOrderForCustomer, PlaceOrderError } from "../orders";
import type { CheckoutInput } from "../../domain/checkout";

/**
 * Integration suite on a throwaway SQLite DB (schema cloned from dev.db).
 * Covers the money & trust invariants: server-side pricing, atomic stock,
 * idempotent capture, guarded transitions, owner-scoped reads.
 */

const DEV_DB = path.join(process.cwd(), "prisma", "dev.db");
const TEST_DB = path.join(process.cwd(), "prisma", `test-${process.pid}.db`);

let db: PrismaClient;

// fixture ids
let phoneVariantId: string;
let accessoryVariantId: string;

const baseInput: CheckoutInput = {
  firstName: "Ion",
  lastName: "Popescu",
  email: "ion@test.ro",
  phone: "0755123456",
  shippingMethod: "CURIER",
  paymentMethod: "RAMBURS",
  shipStreet: "Str. Test 1",
  shipCity: "Bistrița",
  shipCounty: "BN",
  shipZip: "420001",
  easyboxNote: "",
  billingType: "PF",
  companyName: "",
  companyCui: "",
  companyRegCom: "",
  companyAddress: "",
  couponCode: "",
  customerNote: "",
  acceptTerms: true,
};

async function makeCart(token: string, variantId: string, quantity: number) {
  await db.cart.create({
    data: { token, items: { create: [{ variantId, quantity }] } },
  });
}

beforeAll(async () => {
  fs.copyFileSync(DEV_DB, TEST_DB);
  db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${TEST_DB}` }) });
});

afterAll(async () => {
  await db.$disconnect();
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    const f = TEST_DB + suffix;
    if (fs.existsSync(f)) fs.rmSync(f);
  }
});

beforeEach(async () => {
  // wipe everything, children first
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.cartItem.deleteMany();
  await db.cart.deleteMany();
  await db.priceHistory.deleteMany();
  await db.stockUnit.deleteMany();
  await db.accessoryCompatibility.deleteMany();
  await db.productImage.deleteMany();
  await db.variant.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.deviceModel.deleteMany();

  const cat = await db.category.create({ data: { name: "Telefoane", slug: "telefoane" } });

  // Phone: 1.000,00 lei, exactly ONE physical unit (the contested IMEI).
  const phone = await db.product.create({
    data: {
      title: "Telefon Test",
      slug: "telefon-test",
      description: "t",
      brand: "TestBrand",
      status: "ACTIV",
      isPhone: true,
      categoryId: cat.id,
      variants: {
        create: [{ sku: "PHONE-TEST", priceBani: 100000, stock: 1 }],
      },
    },
    include: { variants: true },
  });
  phoneVariantId = phone.variants[0].id;
  await db.stockUnit.create({
    data: { variantId: phoneVariantId, imei: "350000000000099" },
  });

  // Accessory: 50,00 lei, numeric stock 2.
  const acc = await db.product.create({
    data: {
      title: "Husă Test",
      slug: "husa-test",
      description: "t",
      brand: "TestBrand",
      status: "ACTIV",
      isPhone: false,
      categoryId: cat.id,
      variants: { create: [{ sku: "ACC-TEST", priceBani: 5000, stock: 2 }] },
    },
    include: { variants: true },
  });
  accessoryVariantId = acc.variants[0].id;
});

describe("placeOrder — server-authoritative pricing", () => {
  it("computes totals from DB prices; the client cannot influence money", async () => {
    await makeCart("cart-price", phoneVariantId, 1);
    // NOTE: CheckoutInput has NO money fields at all — that is the point.
    const order = await placeOrder("cart-price", baseInput, db);
    expect(order.subtotalBani).toBe(100000);
    expect(order.shippingBani).toBe(0); // over the 300-lei free threshold
    expect(order.codFeeBani).toBe(500); // ramburs by courier
    expect(order.totalBani).toBe(100500);
  });

  it("charges shipping under the threshold and no COD fee for card", async () => {
    await makeCart("cart-acc", accessoryVariantId, 1);
    const order = await placeOrder(
      "cart-acc",
      { ...baseInput, paymentMethod: "CARD" },
      db,
    );
    expect(order.subtotalBani).toBe(5000);
    expect(order.shippingBani).toBe(1900);
    expect(order.codFeeBani).toBe(0);
    expect(order.totalBani).toBe(6900);
  });

  it("empties the cart after placement", async () => {
    await makeCart("cart-empty", accessoryVariantId, 1);
    await placeOrder("cart-empty", baseInput, db);
    const items = await db.cartItem.findMany({ where: { cart: { token: "cart-empty" } } });
    expect(items).toHaveLength(0);
  });
});

describe("placeOrder — atomic serialized stock (the last IMEI sells once)", () => {
  it("binds the order item to the specific IMEI and mirrors numeric stock", async () => {
    await makeCart("cart-imei", phoneVariantId, 1);
    const order = await placeOrder("cart-imei", baseInput, db);
    const unit = await db.stockUnit.findUnique({ where: { imei: "350000000000099" } });
    expect(unit?.status).toBe("REZERVAT");
    const item = await db.orderItem.findFirst({ where: { orderId: order.id } });
    expect(unit?.orderItemId).toBe(item?.id);
    const variant = await db.variant.findUnique({ where: { id: phoneVariantId } });
    expect(variant?.stock).toBe(0);
  });

  it("two orders race for the last phone: exactly one wins", async () => {
    await makeCart("cart-A", phoneVariantId, 1);
    await makeCart("cart-B", phoneVariantId, 1);
    const results = await Promise.allSettled([
      placeOrder("cart-A", baseInput, db),
      placeOrder("cart-B", { ...baseInput, email: "b@test.ro" }, db),
    ]);
    const wins = results.filter((r) => r.status === "fulfilled");
    const losses = results.filter((r) => r.status === "rejected");
    expect(wins).toHaveLength(1);
    expect(losses).toHaveLength(1);
    // and the loser failed for the right reason
    const reason = (losses[0] as PromiseRejectedResult).reason;
    expect(reason).toBeInstanceOf(PlaceOrderError);
    // stock is not negative, unit reserved exactly once
    const variant = await db.variant.findUnique({ where: { id: phoneVariantId } });
    expect(variant?.stock).toBe(0);
    const orders = await db.order.count();
    expect(orders).toBe(1);
  });

  it("numeric stock cannot go negative on oversell attempts", async () => {
    await makeCart("cart-C", accessoryVariantId, 2);
    await makeCart("cart-D", accessoryVariantId, 2);
    const results = await Promise.allSettled([
      placeOrder("cart-C", baseInput, db),
      placeOrder("cart-D", { ...baseInput, email: "d@test.ro" }, db),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const variant = await db.variant.findUnique({ where: { id: accessoryVariantId } });
    expect(variant?.stock).toBe(0);
  });
});

describe("captureCardPayment — idempotent fulfillment", () => {
  it("a replayed capture (webhook + success page) pays exactly once", async () => {
    await makeCart("cart-pay", accessoryVariantId, 1);
    const order = await placeOrder("cart-pay", { ...baseInput, paymentMethod: "CARD" }, db);

    const first = await captureCardPayment(order.code, "success", db);
    const second = await captureCardPayment(order.code, "success", db);
    const third = await captureCardPayment(order.code, "success", db);
    expect(first.changed).toBe(true);
    expect(second.changed).toBe(false);
    expect(third.changed).toBe(false);

    const paid = await db.order.findUnique({ where: { code: order.code } });
    expect(paid?.paymentStatus).toBe("PLATITA");
    expect(paid?.orderStatus).toBe("CONFIRMATA");
  });

  it("visiting the success flow cannot 'pay' a ramburs order (fraud guard)", async () => {
    await makeCart("cart-fraud", accessoryVariantId, 1);
    const order = await placeOrder("cart-fraud", baseInput, db); // RAMBURS
    const res = await captureCardPayment(order.code, "success", db);
    expect(res.changed).toBe(false);
    const after = await db.order.findUnique({ where: { code: order.code } });
    expect(after?.paymentStatus).toBe("IN_ASTEPTARE");
  });
});

describe("transitionOrder — guarded lifecycle", () => {
  it("rejects illegal jumps (NOUA -> LIVRATA)", async () => {
    await makeCart("cart-t1", accessoryVariantId, 1);
    const order = await placeOrder("cart-t1", baseInput, db);
    await expect(transitionOrder(order.id, "NOUA", "LIVRATA", db)).rejects.toThrow(/Illegal/);
  });

  it("cancellation releases the IMEI and numeric stock exactly once", async () => {
    await makeCart("cart-t2", phoneVariantId, 1);
    const order = await placeOrder("cart-t2", baseInput, db);

    const res = await transitionOrder(order.id, "NOUA", "ANULATA", db);
    expect(res.changed).toBe(true);
    // second cancel attempt is a no-op (already ANULATA)
    const res2 = await transitionOrder(order.id, "NOUA", "ANULATA", db);
    expect(res2.changed).toBe(false);

    const unit = await db.stockUnit.findUnique({ where: { imei: "350000000000099" } });
    expect(unit?.status).toBe("IN_STOC");
    expect(unit?.orderItemId).toBeNull();
    const variant = await db.variant.findUnique({ where: { id: phoneVariantId } });
    expect(variant?.stock).toBe(1); // restored once, not twice
  });
});

describe("placeOrder — coupons (server-authoritative discounts)", () => {
  it("applies the discount from the DB coupon, never from the client", async () => {
    await db.coupon.create({
      data: { code: "TEST10", type: "PROCENT", value: 10 },
    });
    await makeCart("cart-coupon", phoneVariantId, 1);
    const order = await placeOrder(
      "cart-coupon",
      { ...baseInput, paymentMethod: "CARD", couponCode: "test 10" }, // messy input, normalized
      db,
    );
    expect(order.discountBani).toBe(10000); // 10% din 1.000 lei
    expect(order.couponCode).toBe("TEST10");
    expect(order.totalBani).toBe(100000 - 10000); // free shipping, card, no COD
    const coupon = await db.coupon.findUnique({ where: { code: "TEST10" } });
    expect(coupon?.usedCount).toBe(1);
  });

  it("rejects expired/exhausted coupons and leaves the cart intact", async () => {
    await db.coupon.create({
      data: { code: "MORT", type: "SUMA_FIXA", value: 5000, maxUses: 1, usedCount: 1 },
    });
    await makeCart("cart-coupon2", accessoryVariantId, 1);
    await expect(
      placeOrder("cart-coupon2", { ...baseInput, couponCode: "MORT" }, db),
    ).rejects.toThrow(/maxim/);
    // the failed order did not consume stock or the cart
    const items = await db.cartItem.findMany({ where: { cart: { token: "cart-coupon2" } } });
    expect(items).toHaveLength(1);
    const variant = await db.variant.findUnique({ where: { id: accessoryVariantId } });
    expect(variant?.stock).toBe(2);
  });

  it("two concurrent checkouts cannot exceed maxUses (optimistic lock)", async () => {
    await db.coupon.create({
      data: { code: "ULTIM", type: "SUMA_FIXA", value: 1000, maxUses: 1 },
    });
    await makeCart("cart-race-a", accessoryVariantId, 1);
    await makeCart("cart-race-b", accessoryVariantId, 1);
    const results = await Promise.allSettled([
      placeOrder("cart-race-a", { ...baseInput, couponCode: "ULTIM" }, db),
      placeOrder("cart-race-b", { ...baseInput, email: "b@test.ro", couponCode: "ULTIM" }, db),
    ]);
    const wins = results.filter((r) => r.status === "fulfilled");
    expect(wins.length).toBeLessThanOrEqual(1);
    const coupon = await db.coupon.findUnique({ where: { code: "ULTIM" } });
    expect(coupon?.usedCount).toBeLessThanOrEqual(1);
  });
});

describe("getOrderForCustomer — owner-scoped reads", () => {
  it("returns the order only when code AND email match", async () => {
    await makeCart("cart-own", accessoryVariantId, 1);
    const order = await placeOrder("cart-own", baseInput, db);
    expect(await getOrderForCustomer(order.code, "ion@test.ro", db)).not.toBeNull();
    expect(await getOrderForCustomer(order.code, "altcineva@test.ro", db)).toBeNull();
    expect(await getOrderForCustomer("GSM-XXXXXX", "ion@test.ro", db)).toBeNull();
  });
});
