import { assertBani } from "./money";

/**
 * Pure cart/checkout math. The server recomputes everything here at submit
 * time from DB prices — a client-sent total is never trusted.
 */

export const SHIPPING_METHODS = ["CURIER", "EASYBOX", "RIDICARE_MAGAZIN"] as const;
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

export const PAYMENT_METHODS = ["RAMBURS", "CARD"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface ShippingConfig {
  courierBani: number; // flat courier fee
  easyboxBani: number; // flat locker fee
  freeShippingThresholdBani: number; // free shipping at/above this subtotal
  codFeeBani: number; // extra fee when paying cash on delivery (ramburs)
}

export const DEFAULT_SHIPPING_CONFIG: ShippingConfig = {
  courierBani: 1900, // 19 lei
  easyboxBani: 1500, // 15 lei
  freeShippingThresholdBani: 30000, // free over 300 lei
  codFeeBani: 500, // ramburs +5 lei (market pattern: nudge toward card)
};

export interface CartLine {
  unitPriceBani: number;
  quantity: number;
}

export interface CartTotals {
  subtotalBani: number;
  shippingBani: number;
  codFeeBani: number;
  totalBani: number;
}

export function computeCartTotals(
  lines: ReadonlyArray<CartLine>,
  shippingMethod: ShippingMethod,
  paymentMethod: PaymentMethod,
  config: ShippingConfig = DEFAULT_SHIPPING_CONFIG,
): CartTotals {
  let subtotal = 0;
  for (const line of lines) {
    assertBani(line.unitPriceBani, "unitPriceBani");
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new Error(`quantity must be a positive integer, got ${line.quantity}`);
    }
    subtotal += line.unitPriceBani * line.quantity;
  }

  let shipping = 0;
  if (shippingMethod === "CURIER") shipping = config.courierBani;
  else if (shippingMethod === "EASYBOX") shipping = config.easyboxBani;
  // RIDICARE_MAGAZIN is always free.

  if (shippingMethod !== "RIDICARE_MAGAZIN" && subtotal >= config.freeShippingThresholdBani) {
    shipping = 0;
  }

  // Ramburs fee applies only when a courier actually collects cash.
  // Easybox lockers accept card-only payment, so no COD there either.
  const codFee =
    paymentMethod === "RAMBURS" && shippingMethod === "CURIER" ? config.codFeeBani : 0;

  return {
    subtotalBani: subtotal,
    shippingBani: shipping,
    codFeeBani: codFee,
    totalBani: subtotal + shipping + codFee,
  };
}
