import { createHash } from "node:crypto";
import { importSPKI, jwtVerify } from "jose";
import type { PaymentProvider } from "./types";

/**
 * NETOPIA Payments API v2 adapter (go-live) — hosted payment page flow:
 * we POST /payment/card/start with an EMPTY card instrument, Netopia
 * returns paymentURL, the customer types the card on THEIR page (3DS
 * included, zero PCI scope for us), and the money truth arrives on the
 * IPN webhook (src/app/api/netopia/ipn/route.ts), never on the browser
 * redirect.
 *
 * Env: NETOPIA_API_KEY (admin → Profile → Security; raw value in the
 * Authorization header, NO "Bearer"), NETOPIA_POS_SIGNATURE (admin →
 * Point of sale → Technical settings), NETOPIA_PUBLIC_KEY (PEM, verifies
 * IPN JWTs), NETOPIA_LIVE ("true" = production host; anything else =
 * sandbox — safe default). Sandbox and live keys are NOT interchangeable.
 *
 * VERIFY AT GO-LIVE (sandbox first — test cards in GO-LIVE.md §5):
 * which payment.status arrives on a successful sandbox payment (we
 * accept 3=paid / 5=confirmed) and that the IPN URL is publicly
 * reachable. Refunds are done from the Netopia dashboard (orders are
 * findable there by orderID = our order code).
 */

const BASES = {
  sandbox: "https://secure-sandbox.netopia-payments.com",
  live: "https://secure.netopia-payments.com",
} as const;

const base = () => (process.env.NETOPIA_LIVE === "true" ? BASES.live : BASES.sandbox);

/** 3 = paid, 5 = confirmed → money received. (Netopia's own SDK also
 *  treats 1 "new" as confirmed; we deliberately DON'T — "new" proves no
 *  money. Revisit against sandbox evidence at go-live.) */
export const NETOPIA_PAID_STATUSES = new Set([3, 5]);
/** 4 canceled, 11 error, 12 declined, 13 fraud → payment failed. */
export const NETOPIA_FAILED_STATUSES = new Set([4, 11, 12, 13]);

export const netopiaPaymentProvider: PaymentProvider = {
  name: "netopia",
  isDemo: false,
  async startPayment(order) {
    const appUrl = process.env.APP_URL ?? "http://localhost:3005";
    const orderUrl = `${appUrl}/comanda/${encodeURIComponent(order.code)}?email=${encodeURIComponent(order.email)}`;
    const res = await fetch(`${base()}/payment/card/start`, {
      method: "POST",
      headers: {
        Authorization: process.env.NETOPIA_API_KEY ?? "",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        config: {
          notifyUrl: `${appUrl}/api/netopia/ipn`,
          redirectUrl: orderUrl,
          cancelUrl: `${orderUrl}&plata=failure`,
          language: "ro",
        },
        payment: {
          options: { installments: 0, bonus: 0 },
          // Empty instrument = hosted payment page (card entry on Netopia).
          instrument: { type: "card", account: "", expMonth: 0, expYear: 0, secretCode: "", token: "" },
          data: {},
        },
        order: {
          ntpID: "",
          posSignature: process.env.NETOPIA_POS_SIGNATURE,
          orderID: order.code,
          dateTime: new Date().toISOString(),
          description: `Comandă online ${order.code}`,
          amount: order.totalBani / 100, // lei, major units per official examples
          currency: "RON",
          billing: {
            email: order.email,
            phone: order.phone ?? "",
            firstName: order.firstName ?? "",
            lastName: order.lastName ?? "",
            city: order.city ?? "",
            country: 642, // ISO 3166-1 numeric, Romania
            countryName: "Romania",
            state: order.county ?? "",
            postalCode: order.zip ?? "",
            details: "",
          },
          installments: { selected: 0, available: [0] },
          data: {},
        },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Netopia ${res.status}: ${text.slice(0, 300)}`);
    const json = JSON.parse(text) as {
      payment?: { paymentURL?: string };
      error?: { code?: string; message?: string };
    };
    const url = json.payment?.paymentURL;
    if (!url) {
      throw new Error(`Netopia: no paymentURL (${json.error?.code ?? "?"}: ${json.error?.message ?? "?"})`);
    }
    return { redirectUrl: url };
  },
};

export interface NetopiaNotification {
  orderID: string;
  status: number;
  ntpID: string;
}

/**
 * IPN authenticity check, exactly what Netopia's official SDKs do:
 * the Verification-token header is an RS512 JWT whose `iss` must be
 * "NETOPIA Payments", `aud` must contain our POS signature, and `sub`
 * must equal base64(sha512(RAW body)) — so the caller must hand us the
 * raw bytes, before any JSON parsing.
 */
export async function verifyNetopiaIpn(
  rawBody: string,
  token: string | null,
): Promise<NetopiaNotification> {
  if (!token) throw new Error("missing Verification-token header");
  const pem = process.env.NETOPIA_PUBLIC_KEY;
  if (!pem) throw new Error("NETOPIA_PUBLIC_KEY not set");
  // Env stores may escape newlines; PEM needs real ones.
  const key = await importSPKI(pem.replace(/\\n/g, "\n"), "RS512");
  const { payload } = await jwtVerify(token, key, {
    algorithms: ["RS512"],
    issuer: "NETOPIA Payments",
    audience: process.env.NETOPIA_POS_SIGNATURE,
  });
  const bodyHash = createHash("sha512").update(rawBody).digest("base64");
  if (payload.sub !== bodyHash) throw new Error("IPN body hash mismatch");

  const parsed = JSON.parse(rawBody) as {
    payment?: { status?: number; ntpID?: string };
    order?: { orderID?: string };
  };
  const orderID = parsed.order?.orderID;
  const status = parsed.payment?.status;
  if (!orderID || typeof status !== "number") throw new Error("malformed IPN payload");
  return { orderID, status, ntpID: parsed.payment?.ntpID ?? "" };
}
