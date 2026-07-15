import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "../../../generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { placeOrder, captureCardPayment, transitionOrder } from "../orders";
import { consumeSetPasswordToken, issueSetPasswordToken } from "../accounts";
import type { CheckoutInput } from "../../domain/checkout";

/**
 * SABOTEUR LOG (per ARHITECTURA-APLICATII Faza 5 — tests must be able to
 * FAIL): removing the numeric stock guard (updateMany stock >= qty) makes
 * the 10-buyer accessory test fail → the suite bites. Removing the IMEI
 * claim guard (status IN_STOC) is NOT detectable here because better-
 * sqlite3 serializes transactions — that guard protects real overlapping
 * transactions on production Postgres and is enforced by code review;
 * re-run the saboteur against Neon after go-live.
 *
 * HARDENING SUITE — adversarial scenarios that try to BREAK the money
 * invariants, not confirm the happy path:
 *   - N-way races on scarce stock (winners get DISTINCT physical units)
 *   - full transaction rollback on partial failure in multi-item orders
 *   - double-cancel races (restock exactly once)
 *   - concurrent token consumption (single winner)
 *   - coupon maxUses under concurrent assault
 */

const DEV_DB = path.join(process.cwd(), "prisma", "dev.db");
const TEST_DB = path.join(process.cwd(), "prisma", `test-hard-${process.pid}.db`);

let db: PrismaClient;
let phoneVariantId: string;
let accessoryVariantId: string;

const baseInput: CheckoutInput = {
  firstName: "Ion",
  lastName: "Hard",
  email: "hard@test.ro",
  phone: "0755123456",
  shippingMethod: "CURIER",
  paymentMethod: "RAMBURS",
  shipStreet: "Str. Hard 1",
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

async function makeCart(token: string, items: Array<{ variantId: string; quantity: number }>) {
  await db.cart.create({ data: { token, items: { create: items } } });
}

beforeAll(() => {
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
  await db.setPasswordToken.deleteMany();
  await db.coupon.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.cartItem.deleteMany();
  await db.cart.deleteMany();
  await db.priceHistory.deleteMany();
  await db.stockUnit.deleteMany();
  await db.productImage.deleteMany();
  await db.variant.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.user.deleteMany();

  const cat = await db.category.create({ data: { name: "T", slug: "t" } });
  const phone = await db.product.create({
    data: {
      title: "Telefon Rar",
      slug: "telefon-rar",
      description: "t",
      brand: "X",
      status: "ACTIV",
      isPhone: true,
      categoryId: cat.id,
      variants: { create: [{ sku: "RAR", priceBani: 100000, stock: 3 }] },
    },
    include: { variants: true },
  });
  phoneVariantId = phone.variants[0].id;
  for (let i = 1; i <= 3; i++) {
    await db.stockUnit.create({
      data: { variantId: phoneVariantId, imei: `35000000000010${i}` },
    });
  }

  const acc = await db.product.create({
    data: {
      title: "Husă Comună",
      slug: "husa-comuna",
      description: "t",
      brand: "X",
      status: "ACTIV",
      isPhone: false,
      categoryId: cat.id,
      variants: { create: [{ sku: "COMUN", priceBani: 5000, stock: 5 }] },
    },
    include: { variants: true },
  });
  accessoryVariantId = acc.variants[0].id;
});

describe("N-way stock races (the Black Friday scenario)", () => {
  it("10 concurrent buyers, 3 phones: exactly 3 win and every winner gets a DISTINCT IMEI", async () => {
    for (let i = 0; i < 10; i++) await makeCart(`bf-${i}`, [{ variantId: phoneVariantId, quantity: 1 }]);

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) =>
        placeOrder(`bf-${i}`, { ...baseInput, email: `bf${i}@test.ro` }, db),
      ),
    );

    const wins = results.filter((r) => r.status === "fulfilled");
    expect(wins).toHaveLength(3);

    // stock accounting is exact
    const variant = await db.variant.findUnique({ where: { id: phoneVariantId } });
    expect(variant?.stock).toBe(0);
    const reserved = await db.stockUnit.findMany({ where: { status: "REZERVAT" } });
    expect(reserved).toHaveLength(3);

    // THE invariant: no two orders share a physical unit
    const allocations = await db.stockUnit.findMany({
      where: { orderItemId: { not: null } },
      select: { imei: true, orderItemId: true },
    });
    expect(allocations).toHaveLength(3);
    const distinctImeis = new Set(allocations.map((a) => a.imei));
    const distinctItems = new Set(allocations.map((a) => a.orderItemId));
    expect(distinctImeis.size).toBe(3);
    expect(distinctItems.size).toBe(3);
  });

  it("10 concurrent buyers of 2 pieces each, 5 accessories in stock: exactly 2 win, stock 1 left", async () => {
    for (let i = 0; i < 10; i++)
      await makeCart(`acc-${i}`, [{ variantId: accessoryVariantId, quantity: 2 }]);
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) =>
        placeOrder(`acc-${i}`, { ...baseInput, email: `acc${i}@test.ro` }, db),
      ),
    );
    const wins = results.filter((r) => r.status === "fulfilled").length;
    expect(wins).toBe(2);
    const variant = await db.variant.findUnique({ where: { id: accessoryVariantId } });
    expect(variant?.stock).toBe(1); // 5 - 2*2, never negative, never oversold
  });
});

describe("multi-item atomicity (partial failure must roll back EVERYTHING)", () => {
  it("cart with in-stock accessory + out-of-stock phone: no order, no decrement, cart intact", async () => {
    // drain the phone first
    await makeCart("drain", [{ variantId: phoneVariantId, quantity: 3 }]);
    await placeOrder("drain", { ...baseInput, email: "drain@test.ro" }, db);

    await makeCart("mixt", [
      { variantId: accessoryVariantId, quantity: 1 },
      { variantId: phoneVariantId, quantity: 1 },
    ]);
    const before = await db.variant.findUnique({ where: { id: accessoryVariantId } });

    await expect(placeOrder("mixt", baseInput, db)).rejects.toThrow(/Stoc insuficient/);

    // the accessory decrement from earlier in the transaction was rolled back
    const after = await db.variant.findUnique({ where: { id: accessoryVariantId } });
    expect(after?.stock).toBe(before?.stock);
    // no phantom order for this buyer
    expect(await db.order.count({ where: { email: "hard@test.ro" } })).toBe(0);
    // the cart survives so the customer can fix it
    const items = await db.cartItem.findMany({ where: { cart: { token: "mixt" } } });
    expect(items).toHaveLength(2);
  });

  it("product archived after being carted: order fails cleanly, nothing leaks", async () => {
    await makeCart("arh", [{ variantId: accessoryVariantId, quantity: 1 }]);
    await db.product.update({ where: { slug: "husa-comuna" }, data: { status: "ARHIVAT" } });
    await expect(placeOrder("arh", baseInput, db)).rejects.toThrow(/nu mai este disponibil/);
    expect(await db.order.count()).toBe(0);
    const v = await db.variant.findUnique({ where: { id: accessoryVariantId } });
    expect(v?.stock).toBe(5);
  });
});

describe("double-action races", () => {
  it("concurrent double-cancel restocks EXACTLY once", async () => {
    await makeCart("dc", [{ variantId: phoneVariantId, quantity: 2 }]);
    const order = await placeOrder("dc", baseInput, db);

    const results = await Promise.allSettled([
      transitionOrder(order.id, "NOUA", "ANULATA", db),
      transitionOrder(order.id, "NOUA", "ANULATA", db),
    ]);
    const changed = results.filter(
      (r) => r.status === "fulfilled" && (r.value as { changed: boolean }).changed,
    );
    expect(changed).toHaveLength(1);

    const variant = await db.variant.findUnique({ where: { id: phoneVariantId } });
    expect(variant?.stock).toBe(3); // restored to 3, NOT 5
    const inStoc = await db.stockUnit.count({ where: { status: "IN_STOC" } });
    expect(inStoc).toBe(3);
  });

  it("concurrent success+failure capture never double-applies", async () => {
    await makeCart("cap", [{ variantId: accessoryVariantId, quantity: 1 }]);
    const order = await placeOrder("cap", { ...baseInput, paymentMethod: "CARD" }, db);

    await Promise.allSettled([
      captureCardPayment(order.code, "success", db),
      captureCardPayment(order.code, "failure", db),
    ]);
    const after = await db.order.findUnique({ where: { code: order.code } });
    // whichever won, the state is one of the two sane outcomes — and a
    // failure arriving after success can never un-pay the order
    expect(["PLATITA", "ESUATA"]).toContain(after?.paymentStatus);
    if (after?.paymentStatus === "PLATITA") {
      const again = await captureCardPayment(order.code, "failure", db);
      expect(again.changed).toBe(false);
      const still = await db.order.findUnique({ where: { code: order.code } });
      expect(still?.paymentStatus).toBe("PLATITA");
    }
  });

  it("a late card payment can NEVER resurrect a cancelled order (no oversell)", async () => {
    await makeCart("resu", [{ variantId: phoneVariantId, quantity: 1 }]);
    const order = await placeOrder("resu", { ...baseInput, paymentMethod: "CARD" }, db);
    // customer's card fails → recovery email path
    await captureCardPayment(order.code, "failure", db);
    // shop cancels; stock + IMEI go back on sale, and a paid order would refund
    await transitionOrder(order.id, "NOUA", "ANULATA", db);
    const freedImeis = await db.stockUnit.count({ where: { status: "IN_STOC" } });
    expect(freedImeis).toBe(3);
    // …then the stale recovery link is clicked and "succeeds"
    const res = await captureCardPayment(order.code, "success", db);
    expect(res.changed).toBe(false);
    const after = await db.order.findUnique({ where: { code: order.code } });
    expect(after?.orderStatus).toBe("ANULATA"); // NOT resurrected to CONFIRMATA
    expect(after?.paymentStatus).not.toBe("PLATITA"); // no money recorded on a dead order
    expect(await db.stockUnit.count({ where: { status: "IN_STOC" } })).toBe(3); // still all free
  });

  it("cancelling a PAID card order marks the payment RAMBURSATA (never 'încasată' on a cancel)", async () => {
    await makeCart("refund", [{ variantId: accessoryVariantId, quantity: 1 }]);
    const order = await placeOrder("refund", { ...baseInput, paymentMethod: "CARD" }, db);
    await captureCardPayment(order.code, "success", db); // NOUA → CONFIRMATA + PLATITA
    const paid = await db.order.findUnique({ where: { code: order.code } });
    expect(paid?.paymentStatus).toBe("PLATITA");
    await transitionOrder(order.id, "CONFIRMATA", "ANULATA", db);
    const after = await db.order.findUnique({ where: { code: order.code } });
    expect(after?.paymentStatus).toBe("RAMBURSATA");
  });

  it("a card payment that lands after the shop shipped does NOT drag status back", async () => {
    await makeCart("late", [{ variantId: accessoryVariantId, quantity: 1 }]);
    const order = await placeOrder("late", { ...baseInput, paymentMethod: "CARD" }, db);
    // shop moves it forward manually while payment is still pending
    await transitionOrder(order.id, "NOUA", "CONFIRMATA", db);
    await transitionOrder(order.id, "CONFIRMATA", "IN_PREGATIRE", db);
    await transitionOrder(order.id, "IN_PREGATIRE", "EXPEDIATA", db);
    // the delayed capture arrives
    const res = await captureCardPayment(order.code, "success", db);
    expect(res.changed).toBe(true);
    const after = await db.order.findUnique({ where: { code: order.code } });
    expect(after?.paymentStatus).toBe("PLATITA"); // money recorded
    expect(after?.orderStatus).toBe("EXPEDIATA"); // status NOT pulled back to CONFIRMATA
  });

  it("the same set-password token consumed concurrently has ONE winner", async () => {
    await makeCart("tok", [{ variantId: accessoryVariantId, quantity: 1 }]);
    await placeOrder("tok", { ...baseInput, email: "tok@test.ro" }, db);
    const raw = await issueSetPasswordToken("tok@test.ro", "GSM-TOKEN1", db);

    const results = await Promise.allSettled([
      consumeSetPasswordToken(raw, "parola-unu-1234", db),
      consumeSetPasswordToken(raw, "parola-doi-5678", db),
    ]);
    const wins = results.filter((r) => r.status === "fulfilled");
    expect(wins).toHaveLength(1);
    expect(await db.user.count({ where: { email: "tok@test.ro" } })).toBe(1);
  });
});

describe("coupon under assault", () => {
  it("6 concurrent checkouts on maxUses=2: usedCount never exceeds 2", async () => {
    await db.coupon.create({
      data: { code: "LIMITAT", type: "SUMA_FIXA", value: 1000, maxUses: 2 },
    });
    for (let i = 0; i < 6; i++)
      await makeCart(`cp-${i}`, [{ variantId: accessoryVariantId, quantity: 1 }]);

    const results = await Promise.allSettled(
      Array.from({ length: 6 }, (_, i) =>
        placeOrder(`cp-${i}`, { ...baseInput, email: `cp${i}@test.ro`, couponCode: "LIMITAT" }, db),
      ),
    );
    const coupon = await db.coupon.findUnique({ where: { code: "LIMITAT" } });
    expect(coupon!.usedCount).toBeLessThanOrEqual(2);

    // every order that DID go through with the coupon carries a real discount
    const discounted = await db.order.findMany({ where: { couponCode: "LIMITAT" } });
    expect(discounted.length).toBe(coupon!.usedCount);
    for (const o of discounted) {
      expect(o.discountBani).toBe(1000);
      expect(o.totalBani).toBeGreaterThan(0);
    }
    // and nobody got a silent free discount
    const winners = results.filter((r) => r.status === "fulfilled").length;
    const zeroDiscount = await db.order.count({ where: { couponCode: "", discountBani: 0 } });
    expect(winners).toBe(discounted.length + zeroDiscount);
  });

  it("a fixed coupon larger than the subtotal can never push the total negative", async () => {
    await db.coupon.create({
      data: { code: "URIAS", type: "SUMA_FIXA", value: 999999, maxUses: null },
    });
    await makeCart("uri", [{ variantId: accessoryVariantId, quantity: 1 }]);
    const order = await placeOrder(
      "uri",
      { ...baseInput, paymentMethod: "CARD", couponCode: "URIAS" },
      db,
    );
    expect(order.discountBani).toBe(5000); // capped at subtotal
    expect(order.totalBani).toBe(1900); // only shipping remains
    expect(order.totalBani).toBeGreaterThanOrEqual(0);
  });
});
