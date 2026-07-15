import type { PrismaClient } from "@/generated/prisma/client";
import { db as defaultDb } from "@/lib/db";
import { computeCartTotals } from "@/lib/domain/cart";
import type { CheckoutInput } from "@/lib/domain/checkout";
import { generateOrderCode } from "@/lib/domain/order-code";
import { assertTransition, type OrderStatus } from "@/lib/domain/order-status";
import { normalizeCui, normalizeRoPhone } from "@/lib/domain/validators";
import { getShippingConfig } from "@/lib/services/settings";
import { evaluateCoupon, normalizeCouponCode } from "@/lib/domain/coupon";

/**
 * Order lifecycle service. The client is injectable (SOLID/D) so
 * integration tests run against a throwaway database.
 *
 * MONEY & TRUST INVARIANTS (architecture.md):
 *  - totals recomputed HERE from DB prices, inside the transaction;
 *  - stock check + allocation + order creation are ONE transaction;
 *  - phones allocate specific IMEIs (StockUnit) — the same physical
 *    device can never be sold twice;
 *  - payment capture is idempotent (guarded updateMany).
 */

export class PlaceOrderError extends Error {
  constructor(
    message: string,
    public readonly reason: "EMPTY_CART" | "OUT_OF_STOCK" | "CART_NOT_FOUND" | "COUPON_INVALID",
  ) {
    super(message);
  }
}

export async function placeOrder(
  cartToken: string,
  input: CheckoutInput,
  db: PrismaClient = defaultDb,
  /** Session user id — orders placed while logged in belong to the account immediately. */
  userId: string | null = null,
) {
  return db.$transaction(async (tx) => {
    const cart = await tx.cart.findUnique({
      where: { token: cartToken },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: { select: { title: true, isPhone: true, status: true } },
                stockUnits: { where: { status: "IN_STOC" }, select: { id: true } },
              },
            },
          },
        },
      },
    });
    if (!cart) throw new PlaceOrderError("Coșul nu există.", "CART_NOT_FOUND");
    if (cart.items.length === 0) throw new PlaceOrderError("Coșul este gol.", "EMPTY_CART");

    // 1. Re-price from the DB (client totals are never accepted), with the
    //    shop's live shipping settings.
    const shippingConfig = await getShippingConfig(db);
    const totals = computeCartTotals(
      cart.items.map((i) => ({ unitPriceBani: i.variant.priceBani, quantity: i.quantity })),
      input.shippingMethod,
      input.paymentMethod,
      shippingConfig,
    );

    // 1b. Coupon: the client sends only a CODE; the discount is computed
    //     here and the use is claimed with an optimistic lock so maxUses
    //     can never be exceeded by concurrent checkouts.
    let discountBani = 0;
    let couponCode = "";
    if (input.couponCode) {
      const code = normalizeCouponCode(input.couponCode);
      const coupon = await tx.coupon.findUnique({ where: { code } });
      const verdict = evaluateCoupon(coupon, totals.subtotalBani);
      if (!verdict.ok) throw new PlaceOrderError(verdict.reason, "COUPON_INVALID");
      const claimed = await tx.coupon.updateMany({
        where: { code, usedCount: coupon!.usedCount, active: true },
        data: { usedCount: { increment: 1 } },
      });
      if (claimed.count === 0) {
        throw new PlaceOrderError("Codul tocmai a fost epuizat. Încearcă din nou.", "COUPON_INVALID");
      }
      discountBani = verdict.discountBani;
      couponCode = code;
    }

    // 2. Unique human-facing code.
    let code = generateOrderCode();
    while (await tx.order.findUnique({ where: { code }, select: { id: true } })) {
      code = generateOrderCode();
    }

    // 3. Create the order shell.
    const order = await tx.order.create({
      data: {
        code,
        userId,
        paymentMethod: input.paymentMethod,
        shippingMethod: input.shippingMethod,
        email: input.email.toLowerCase(),
        phone: normalizeRoPhone(input.phone),
        firstName: input.firstName,
        lastName: input.lastName,
        shipStreet: input.shipStreet,
        shipCity: input.shipCity,
        shipCounty: input.shipCounty,
        shipZip: input.shipZip,
        easyboxNote: input.easyboxNote,
        billingType: input.billingType,
        companyName: input.companyName,
        companyCui: input.billingType === "PJ" ? normalizeCui(input.companyCui) : "",
        companyRegCom: input.companyRegCom,
        companyAddress: input.companyAddress,
        customerNote: input.customerNote,
        subtotalBani: totals.subtotalBani,
        discountBani,
        couponCode,
        shippingBani: totals.shippingBani,
        codFeeBani: totals.codFeeBani,
        totalBani: totals.totalBani - discountBani,
      },
    });

    // 4. Allocate stock line by line — guarded, so a concurrent order on
    //    the same last unit makes exactly one of the two fail.
    for (const item of cart.items) {
      const v = item.variant;
      if (v.product.status !== "ACTIV") {
        throw new PlaceOrderError(`„${v.product.title}" nu mai este disponibil.`, "OUT_OF_STOCK");
      }
      const label = [
        v.storageGb ? `${v.storageGb} GB` : null,
        v.color,
        v.condition !== "NOU" ? v.condition : null,
        v.grade,
      ]
        .filter(Boolean)
        .join(" · ");

      const orderItem = await tx.orderItem.create({
        data: {
          orderId: order.id,
          variantId: v.id,
          titleSnapshot: v.product.title,
          variantSnapshot: label,
          unitPriceBani: v.priceBani,
          quantity: item.quantity,
        },
      });

      if (v.product.isPhone) {
        // Serialized: claim SPECIFIC free units; count the claims.
        const unitIds = v.stockUnits.slice(0, item.quantity).map((u) => u.id);
        const claimed = await tx.stockUnit.updateMany({
          where: { id: { in: unitIds }, status: "IN_STOC" },
          data: { status: "REZERVAT", orderItemId: orderItem.id },
        });
        if (claimed.count < item.quantity) {
          throw new PlaceOrderError(
            `Stoc insuficient pentru „${v.product.title}".`,
            "OUT_OF_STOCK",
          );
        }
        // Mirror the numeric stock for consistency in listings.
        await tx.variant.update({
          where: { id: v.id },
          data: { stock: { decrement: item.quantity } },
        });
      } else {
        // Numeric: guarded decrement — fails when stock ran out meanwhile.
        const dec = await tx.variant.updateMany({
          where: { id: v.id, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (dec.count === 0) {
          throw new PlaceOrderError(
            `Stoc insuficient pentru „${v.product.title}".`,
            "OUT_OF_STOCK",
          );
        }
      }
    }

    // 5. Empty the cart.
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return order;
  });
}

/**
 * Card-payment capture — IDEMPOTENT: only the first call flips
 * IN_ASTEPTARE → PLATITA (+ auto-confirm); replays are no-ops.
 * This is the single fulfillment path for webhook AND confirmation-page
 * fallback (they may both fire).
 */
export async function captureCardPayment(
  code: string,
  outcome: "success" | "failure",
  db: PrismaClient = defaultDb,
) {
  // A cancelled/returned order is closed: a late gateway callback (or a
  // stale recovery link) must NOT resurrect it or move its money.
  const openOrder = { notIn: ["ANULATA", "RETURNATA"] as string[] };

  if (outcome === "failure") {
    const res = await db.order.updateMany({
      where: { code, paymentStatus: "IN_ASTEPTARE", paymentMethod: "CARD", orderStatus: openOrder },
      data: { paymentStatus: "ESUATA" },
    });
    return { changed: res.count > 0 };
  }
  // Mark paid first (the money invariant), then auto-confirm ONLY from
  // NOUA — so a payment that lands after the shop already advanced the
  // order (CONFIRMATA/EXPEDIATA…) never drags its status backwards.
  const res = await db.order.updateMany({
    where: {
      code,
      paymentStatus: { in: ["IN_ASTEPTARE", "ESUATA"] },
      paymentMethod: "CARD",
      orderStatus: openOrder,
    },
    data: { paymentStatus: "PLATITA" },
  });
  if (res.count > 0) {
    await db.order.updateMany({
      where: { code, orderStatus: "NOUA" },
      data: { orderStatus: "CONFIRMATA" },
    });
  }
  return { changed: res.count > 0 };
}

/** Guest order lookup: code + email must BOTH match (owner-scoped read). */
export async function getOrderForCustomer(
  code: string,
  email: string,
  db: PrismaClient = defaultDb,
) {
  const order = await db.order.findUnique({
    where: { code: code.trim().toUpperCase() },
    include: { items: true },
  });
  if (!order || order.email !== email.trim().toLowerCase()) return null;
  return order;
}

/**
 * Admin/status transitions — enforced twice: the transition map throws on
 * an illegal jump, and the guarded updateMany makes the write atomic.
 * Cancellation releases stock exactly once (it only succeeds from
 * statuses that still hold stock).
 */
export async function transitionOrder(
  orderId: string,
  from: OrderStatus,
  to: OrderStatus,
  db: PrismaClient = defaultDb,
) {
  assertTransition(from, to);
  return db.$transaction(async (tx) => {
    const res = await tx.order.updateMany({
      where: { id: orderId, orderStatus: from },
      data: { orderStatus: to },
    });
    if (res.count === 0) return { changed: false };

    if (to === "ANULATA") {
      // A cancelled order that was already paid by card is refunded — so
      // the admin never sees "încasată ✓" on a cancelled order (the
      // storno of the fiscal invoice is a go-live/manual step).
      await tx.order.updateMany({
        where: { id: orderId, paymentStatus: "PLATITA" },
        data: { paymentStatus: "RAMBURSATA" },
      });
      // Cancellation before delivery: everything goes straight back on sale.
      const items = await tx.orderItem.findMany({
        where: { orderId },
        include: { stockUnits: true },
      });
      for (const item of items) {
        if (item.stockUnits.length > 0) {
          await tx.stockUnit.updateMany({
            where: { orderItemId: item.id },
            data: { status: "IN_STOC", orderItemId: null },
          });
        }
        if (item.variantId) {
          await tx.variant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }
    } else if (to === "RETURNATA") {
      // Returned goods need physical inspection before re-sale: phones are
      // parked as RETURNAT (admin re-activates after checking); nothing is
      // auto-restocked — the stock journal (admin) handles the adjustment.
      await tx.stockUnit.updateMany({
        where: { orderItem: { orderId } },
        data: { status: "RETURNAT" },
      });
    }
    return { changed: true };
  });
}
