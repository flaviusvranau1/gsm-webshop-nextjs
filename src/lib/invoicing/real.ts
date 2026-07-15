import { VAT_RATE_PCT } from "@/lib/domain/money";
import type { InvoiceOrder, InvoicingProvider } from "./types";

/**
 * Oblio.eu adapter (go-live). Plain REST per https://www.oblio.eu/api —
 * the official Node SDK caches its token to a file (awkward on Vercel)
 * and has no e-Factura call, so raw fetch is the better fit here.
 * Env: OBLIO_EMAIL + OBLIO_API_SECRET (Setări → Date cont), OBLIO_CIF
 * (the shop's own CIF), OBLIO_SERIES (invoice series, must exist in the
 * Oblio account). Rate limit upstream: 30 doc-creating requests / 100s —
 * far above this shop's volume, no queue needed.
 * VERIFY AT GO-LIVE: first live invoice checks VAT nomenclature mapping
 * (we send vatPercentage=21) and the PF/no-CNP → 13-zeros SPV behavior.
 */

const BASE = "https://www.oblio.eu";

const lei = (bani: number) => bani / 100; // integer bani → exact 2-decimal lei

let tokenCache: { token: string; expiresAt: number } | null = null;

/** Test hook — token caching is behavior we pin in unit tests. */
export function __resetOblioTokenCache(): void {
  tokenCache = null;
}

async function getToken(): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expiresAt) return tokenCache.token;
  const res = await fetch(`${BASE}/api/authorize/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.OBLIO_EMAIL ?? "",
      client_secret: process.env.OBLIO_API_SECRET ?? "",
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Oblio auth ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: string | number };
  // 60s safety margin so a token never expires mid-request chain.
  tokenCache = {
    token: json.access_token,
    expiresAt: Date.now() + (Number(json.expires_in) - 60) * 1000,
  };
  return tokenCache.token;
}

async function oblioCall<T>(path: string, body: unknown): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Oblio ${res.status}: ${text.slice(0, 300)}`);
  const json = JSON.parse(text) as { status: number; statusMessage: string; data: T };
  if (json.status !== 200) throw new Error(`Oblio: ${json.statusMessage}`);
  return json.data;
}

/**
 * Order lines → Oblio products array. Order matters: the value-discount
 * line uses discountAllAbove, so it must sit AFTER the item lines and
 * BEFORE transport/ramburs (those are never discounted).
 */
export function buildOblioProducts(order: InvoiceOrder): Array<Record<string, unknown>> {
  const products: Array<Record<string, unknown>> = order.items.map((i) => ({
    name: i.variantSnapshot ? `${i.titleSnapshot} (${i.variantSnapshot})` : i.titleSnapshot,
    price: lei(i.unitPriceBani),
    quantity: i.quantity,
    measuringUnit: "buc",
    vatPercentage: VAT_RATE_PCT,
    vatIncluded: 1,
    productType: "Marfa",
    save: 0, // order snapshots must not overwrite the Oblio product list
  }));
  if (order.discountBani > 0) {
    products.push({
      name: order.couponCode ? `Discount (cupon ${order.couponCode})` : "Discount",
      discount: lei(order.discountBani),
      discountType: "valoric",
      discountAllAbove: 1,
    });
  }
  if (order.shippingBani > 0) {
    products.push({
      name: "Transport",
      price: lei(order.shippingBani),
      quantity: 1,
      measuringUnit: "buc",
      vatPercentage: VAT_RATE_PCT,
      vatIncluded: 1,
      productType: "Serviciu",
      save: 0,
    });
  }
  if (order.codFeeBani > 0) {
    products.push({
      name: "Taxă ramburs",
      price: lei(order.codFeeBani),
      quantity: 1,
      measuringUnit: "buc",
      vatPercentage: VAT_RATE_PCT,
      vatIncluded: 1,
      productType: "Serviciu",
      save: 0,
    });
  }
  return products;
}

/** PF: no CNP — we never ask for it; Oblio fills 13 zeros for SPV. */
export function buildOblioClient(order: InvoiceOrder): Record<string, unknown> {
  if (order.billingType === "PJ") {
    return {
      name: order.companyName,
      cif: order.companyCui,
      rc: order.companyRegCom,
      address: order.companyAddress,
      country: "România",
      email: order.email,
    };
  }
  return {
    name: `${order.firstName} ${order.lastName}`.trim(),
    address: order.shipStreet,
    city: order.shipCity,
    state: order.shipCounty,
    country: "România",
    email: order.email,
  };
}

export const oblioInvoicingProvider: InvoicingProvider = {
  isDemo: false,
  async issueInvoice(order) {
    const data = await oblioCall<{ seriesName: string; number: string; link: string }>(
      "/api/docs/invoice",
      {
        cif: process.env.OBLIO_CIF,
        seriesName: process.env.OBLIO_SERIES || "FCT",
        language: "RO",
        idempotencyKey: order.code, // retry-safe: same order → same invoice
        mentions: `Comandă online ${order.code}`,
        client: buildOblioClient(order),
        products: buildOblioProducts(order),
      },
    );
    return { series: data.seriesName, number: String(data.number), url: data.link };
  },
  async sendToSpv(invoice) {
    const data = await oblioCall<{ text: string; sent: boolean; code: number }>(
      "/api/docs/einvoice",
      {
        cif: process.env.OBLIO_CIF,
        seriesName: invoice.series,
        number: invoice.number,
      },
    );
    return { sent: data.sent, message: data.text };
  },
};
