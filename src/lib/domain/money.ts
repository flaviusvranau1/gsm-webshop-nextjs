/**
 * Money is integer "bani" (RON x 100) end-to-end.
 * Formatting happens only at display time via Intl.NumberFormat.
 * VAT note: Romanian standard VAT is 21% since Aug 2025; prices in the
 * catalog are VAT-inclusive (legal requirement for B2C display).
 */

export const VAT_RATE_PCT = 21;

export function assertBani(value: number, label = "amount"): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer (bani), got ${value}`);
  }
}

/** Net (without VAT) from a VAT-inclusive gross, rounded half-up to bani. */
export function netFromGross(grossBani: number, ratePct: number = VAT_RATE_PCT): number {
  assertBani(grossBani, "grossBani");
  return Math.round((grossBani * 100) / (100 + ratePct));
}

/** VAT amount contained in a VAT-inclusive gross. */
export function vatFromGross(grossBani: number, ratePct: number = VAT_RATE_PCT): number {
  return grossBani - netFromGross(grossBani, ratePct);
}

const roLei = new Intl.NumberFormat("ro-RO", {
  style: "currency",
  currency: "RON",
  minimumFractionDigits: 2,
});

/** "123456" bani -> "1.234,56 RON" (ro-RO). */
export function formatBani(bani: number): string {
  assertBani(bani, "bani");
  return roLei.format(bani / 100);
}

/**
 * Display-level installment estimate ("de la X lei/lună"): equal monthly
 * amounts, rounded UP to whole bani so 12 × rate always covers the price.
 * Real installments run through the payment provider at go-live; this is
 * the storefront hint only.
 */
export function monthlyInstallmentBani(priceBani: number, months = 12): number {
  assertBani(priceBani, "priceBani");
  if (!Number.isInteger(months) || months <= 0) {
    throw new Error(`months must be a positive integer, got ${months}`);
  }
  return Math.ceil(priceBani / months);
}

/**
 * Omnibus (Legea 148/2023): a displayed "old" (struck-through) price must be
 * the LOWEST price practiced in the last 30 days. Given a price history,
 * returns that reference price or null when there is no prior history.
 */
export function omnibusReferencePrice(
  history: ReadonlyArray<{ priceBani: number; from: Date }>,
  now: Date,
): number | null {
  const windowStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const relevant = history.filter((h) => h.from <= now);
  if (relevant.length === 0) return null;
  // Prices active at any point inside the window: those starting inside it,
  // plus the one already active when the window opened.
  const inWindow = relevant.filter((h) => h.from >= windowStart);
  const before = relevant.filter((h) => h.from < windowStart);
  if (before.length > 0) {
    const activeAtStart = before.reduce((a, b) => (a.from > b.from ? a : b));
    inWindow.push(activeAtStart);
  }
  if (inWindow.length === 0) return null;
  return Math.min(...inWindow.map((h) => h.priceBani));
}
