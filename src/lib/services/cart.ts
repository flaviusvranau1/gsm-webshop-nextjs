import { cache } from "react";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { computeCartTotals } from "@/lib/domain/cart";

/**
 * Cart service — guest-friendly, cookie-token based.
 * All quantities are clamped to real availability at every touch point;
 * the checkout re-validates everything again inside a transaction.
 */

const CART_COOKIE = "cart_token";
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function getCartToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
}

/** Read-only: returns null instead of creating a cart (safe for RSC pages). */
export async function getCart() {
  const token = await getCartToken();
  if (!token) return null;
  return db.cart.findUnique({
    where: { token },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          variant: {
            include: {
              product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } },
              stockUnits: { where: { status: "IN_STOC" }, select: { id: true } },
            },
          },
        },
      },
    },
  });
}

/** Mutating path (server actions only — may set the cookie). */
export async function getOrCreateCart() {
  const store = await cookies();
  let token = store.get(CART_COOKIE)?.value;
  if (token) {
    const existing = await db.cart.findUnique({ where: { token } });
    if (existing) return existing;
  }
  token = randomBytes(24).toString("base64url");
  const cart = await db.cart.create({ data: { token } });
  store.set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: CART_COOKIE_MAX_AGE,
    path: "/",
  });
  return cart;
}

export function availabilityOf(variant: {
  stock: number;
  stockUnits: { id: string }[];
  product: { isPhone: boolean };
}): number {
  return variant.product.isPhone ? variant.stockUnits.length : variant.stock;
}

export async function addItem(variantId: string, quantity: number) {
  const variant = await db.variant.findUnique({
    where: { id: variantId },
    include: {
      product: { select: { isPhone: true, status: true } },
      stockUnits: { where: { status: "IN_STOC" }, select: { id: true } },
    },
  });
  if (!variant || variant.product.status !== "ACTIV") {
    throw new Error("Produsul nu este disponibil.");
  }
  const available = variant.product.isPhone ? variant.stockUnits.length : variant.stock;
  if (available <= 0) throw new Error("Stoc epuizat.");

  const cart = await getOrCreateCart();
  const existing = await db.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
  });
  const nextQty = Math.min((existing?.quantity ?? 0) + quantity, available);
  await db.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    create: { cartId: cart.id, variantId, quantity: nextQty },
    update: { quantity: nextQty },
  });
  await db.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
}

export async function setItemQuantity(itemId: string, quantity: number) {
  const token = await getCartToken();
  if (!token) return;
  const item = await db.cartItem.findUnique({
    where: { id: itemId },
    include: {
      cart: true,
      variant: {
        include: {
          product: { select: { isPhone: true } },
          stockUnits: { where: { status: "IN_STOC" }, select: { id: true } },
        },
      },
    },
  });
  // Ownership check: the item must belong to THIS visitor's cart.
  if (!item || item.cart.token !== token) return;

  if (quantity <= 0) {
    await db.cartItem.delete({ where: { id: itemId } });
    return;
  }
  const available = item.variant.product.isPhone
    ? item.variant.stockUnits.length
    : item.variant.stock;
  await db.cartItem.update({
    where: { id: itemId },
    data: { quantity: Math.min(quantity, Math.max(available, 1)) },
  });
}

export async function removeItem(itemId: string) {
  await setItemQuantity(itemId, 0);
}

export interface CartSummary {
  lines: Array<{
    itemId: string;
    variantId: string;
    slug: string;
    title: string;
    variantLabel: string;
    imageUrl: string | null;
    unitPriceBani: number;
    quantity: number;
    available: number;
    isPhone: boolean;
    productId: string;
    deviceModelId: string | null;
  }>;
  subtotalBani: number;
  itemCount: number;
}

/** cache(): the Navbar and the page both read the cart in the same
 *  request — dedupe so the DB is hit once per render, not twice. */
export const getCartSummary = cache(async (): Promise<CartSummary> => {
  const cart = await getCart();
  if (!cart) return { lines: [], subtotalBani: 0, itemCount: 0 };

  const lines = cart.items.map((item) => {
    const v = item.variant;
    const labelParts: string[] = [];
    if (v.storageGb) labelParts.push(`${v.storageGb} GB`);
    if (v.color) labelParts.push(v.color);
    if (v.condition !== "NOU") labelParts.push(v.condition);
    return {
      itemId: item.id,
      variantId: v.id,
      slug: v.product.slug,
      title: v.product.title,
      variantLabel: labelParts.join(" · "),
      imageUrl: v.product.images[0]?.url ?? null,
      unitPriceBani: v.priceBani,
      quantity: item.quantity,
      available: v.product.isPhone ? v.stockUnits.length : v.stock,
      isPhone: v.product.isPhone,
      productId: v.productId,
      deviceModelId: v.product.deviceModelId,
    };
  });

  const totals = computeCartTotals(
    lines.map((l) => ({ unitPriceBani: l.unitPriceBani, quantity: l.quantity })),
    "RIDICARE_MAGAZIN", // cart page shows subtotal only; delivery is chosen at checkout
    "CARD",
  );

  return {
    lines,
    subtotalBani: totals.subtotalBani,
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
  };
});

/** Accessories compatible with the phones currently in the cart (cross-sell). */
export async function getCartCrossSell(summary: CartSummary, limit = 4) {
  const modelIds = [
    ...new Set(summary.lines.filter((l) => l.deviceModelId).map((l) => l.deviceModelId!)),
  ];
  if (modelIds.length === 0) return [];
  const inCartProductIds = summary.lines.map((l) => l.productId);
  return db.product.findMany({
    where: {
      status: "ACTIV",
      id: { notIn: inCartProductIds },
      compatibleWith: { some: { deviceModelId: { in: modelIds } } },
    },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: { orderBy: { priceBani: "asc" }, take: 1 },
    },
    take: limit,
  });
}
