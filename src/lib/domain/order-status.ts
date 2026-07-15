/**
 * Order lifecycle as string unions (Postgres-compatible: no Prisma enums).
 * Transitions are enforced through this map — an illegal jump throws, and the
 * DB update is additionally guarded (updateMany WHERE status = from).
 */

export const ORDER_STATUSES = [
  "NOUA",
  "CONFIRMATA",
  "IN_PREGATIRE",
  "EXPEDIATA",
  "LIVRATA",
  "ANULATA",
  "RETURNATA",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["IN_ASTEPTARE", "PLATITA", "RAMBURSATA", "ESUATA"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  NOUA: ["CONFIRMATA", "ANULATA"],
  CONFIRMATA: ["IN_PREGATIRE", "ANULATA"],
  IN_PREGATIRE: ["EXPEDIATA", "ANULATA"],
  EXPEDIATA: ["LIVRATA", "RETURNATA"],
  LIVRATA: ["RETURNATA"],
  ANULATA: [],
  RETURNATA: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Illegal order status transition: ${from} -> ${to}`);
  }
}

/** Statuses in which stock is held by the order (cancel/return releases it). */
export const STOCK_HOLDING_STATUSES: readonly OrderStatus[] = [
  "NOUA",
  "CONFIRMATA",
  "IN_PREGATIRE",
  "EXPEDIATA",
  "LIVRATA",
];

/** Romanian labels for payment status (admin + storefront). */
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  IN_ASTEPTARE: "în așteptare",
  PLATITA: "încasată ✓",
  RAMBURSATA: "rambursată",
  ESUATA: "eșuată",
};

/** Romanian labels for the storefront/admin UI. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  NOUA: "Nouă",
  CONFIRMATA: "Confirmată",
  IN_PREGATIRE: "În pregătire",
  EXPEDIATA: "Expediată",
  LIVRATA: "Livrată",
  ANULATA: "Anulată",
  RETURNATA: "Returnată",
};
