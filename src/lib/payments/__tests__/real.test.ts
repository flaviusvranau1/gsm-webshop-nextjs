import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash, generateKeyPairSync } from "node:crypto";
import { SignJWT } from "jose";

/**
 * Netopia adapter tests with mocked network/db: start-payment wire
 * contract, REAL RS512 IPN verification (a keypair generated here signs
 * genuine JWTs — same crypto path as production), and the IPN route's
 * status→capture mapping. The live gateway is exercised in sandbox at
 * go-live (test cards in GO-LIVE.md §5).
 */

const capture = vi.fn();
vi.mock("@/lib/services/orders", () => ({
  captureCardPayment: (...a: unknown[]) => capture(...a),
}));
const ensureInvoice = vi.fn();
vi.mock("@/lib/services/invoices", () => ({
  ensureInvoiceForOrder: (...a: unknown[]) => ensureInvoice(...a),
}));
const recoveryEmail = vi.fn();
vi.mock("@/lib/services/emails", () => ({
  sendPaymentRecoveryEmail: (...a: unknown[]) => recoveryEmail(...a),
}));
const findUnique = vi.fn();
vi.mock("@/lib/db", () => ({
  db: { order: { findUnique: (...a: unknown[]) => findUnique(...a) } },
}));

import { netopiaPaymentProvider, verifyNetopiaIpn } from "../real";
import { getPaymentProvider } from "../index";
import { POST as ipnPost } from "@/app/api/netopia/ipn/route";

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const publicPem = publicKey.export({ type: "spki", format: "pem" }) as string;

const POS = "AAAA-BBBB-CCCC-DDDD-EEEE";

function ipnBody(status: number, orderID = "GSM-NETO01"): string {
  return JSON.stringify({
    payment: { method: "card", ntpID: "866991", status, amount: 21.49, currency: "RON" },
    order: { orderID, data: {} },
  });
}

async function signIpn(
  body: string,
  opts: { iss?: string; aud?: string; sub?: string } = {},
): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "RS512" })
    .setIssuer(opts.iss ?? "NETOPIA Payments")
    .setAudience(opts.aud ?? POS)
    .setSubject(opts.sub ?? createHash("sha512").update(body).digest("base64"))
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
}

beforeEach(() => {
  vi.stubEnv("NETOPIA_API_KEY", "key_test_1");
  vi.stubEnv("NETOPIA_POS_SIGNATURE", POS);
  vi.stubEnv("NETOPIA_PUBLIC_KEY", publicPem);
  vi.stubEnv("APP_URL", "https://nexusgsm.example");
  capture.mockReset();
  ensureInvoice.mockReset();
  recoveryEmail.mockReset();
  findUnique.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("netopiaPaymentProvider.startPayment", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  it("POSTs the v2 start request (sandbox host, raw API key, lei amount, empty instrument)", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "101", message: "Redirect user to payment page" },
          payment: { ntpID: "123", paymentURL: "https://secure-sandbox.netopia-payments.com/ui/card?p=X", status: 1 },
        }),
        { status: 200 },
      ),
    );

    const res = await netopiaPaymentProvider.startPayment({
      code: "GSM-NETO01",
      totalBani: 214900,
      email: "c@example.com",
      firstName: "Ion",
      lastName: "Pop",
      phone: "0755123456",
      city: "Bistrița",
      county: "BN",
      zip: "420001",
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://secure-sandbox.netopia-payments.com/payment/card/start");
    expect(init.headers.Authorization).toBe("key_test_1"); // raw key, no Bearer
    const body = JSON.parse(init.body);
    expect(body.order).toMatchObject({
      posSignature: POS,
      orderID: "GSM-NETO01",
      amount: 2149, // lei, not bani
      currency: "RON",
    });
    expect(body.order.billing).toMatchObject({ email: "c@example.com", country: 642 });
    expect(body.payment.instrument.account).toBe(""); // hosted page flow
    expect(body.config.notifyUrl).toBe("https://nexusgsm.example/api/netopia/ipn");
    expect(res.redirectUrl).toContain("/ui/card?p=X");
  });

  it("live flag switches the host", async () => {
    vi.stubEnv("NETOPIA_LIVE", "true");
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ payment: { paymentURL: "https://x/y" } }), { status: 200 }),
    );
    await netopiaPaymentProvider.startPayment({ code: "C", totalBani: 100, email: "a@b.ro" });
    expect(fetchMock.mock.calls[0][0]).toBe("https://secure.netopia-payments.com/payment/card/start");
  });

  it("throws when Netopia returns no paymentURL", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: "56", message: "duplicated orderID" } }), {
        status: 200,
      }),
    );
    await expect(
      netopiaPaymentProvider.startPayment({ code: "C", totalBani: 100, email: "a@b.ro" }),
    ).rejects.toThrow(/duplicated orderID/);
  });

  it("factory: Netopia only activates when key AND signature exist", () => {
    expect(getPaymentProvider().isDemo).toBe(false);
    vi.stubEnv("NETOPIA_POS_SIGNATURE", "");
    expect(getPaymentProvider().isDemo).toBe(true);
  });
});

describe("verifyNetopiaIpn", () => {
  it("accepts a genuine notification and parses it", async () => {
    const body = ipnBody(3);
    const notif = await verifyNetopiaIpn(body, await signIpn(body));
    expect(notif).toEqual({ orderID: "GSM-NETO01", status: 3, ntpID: "866991" });
  });

  it("rejects a tampered body (hash mismatch)", async () => {
    const token = await signIpn(ipnBody(12)); // signed over a DECLINED body…
    await expect(verifyNetopiaIpn(ipnBody(3), token)).rejects.toThrow(/hash mismatch/);
  });

  it("rejects a token for another merchant (audience)", async () => {
    const body = ipnBody(3);
    const token = await signIpn(body, { aud: "OTHER-POS" });
    await expect(verifyNetopiaIpn(body, token)).rejects.toThrow();
  });

  it("rejects a forged issuer and a missing token", async () => {
    const body = ipnBody(3);
    await expect(verifyNetopiaIpn(body, await signIpn(body, { iss: "Eve" }))).rejects.toThrow();
    await expect(verifyNetopiaIpn(body, null)).rejects.toThrow(/missing/);
  });
});

describe("IPN route status mapping", () => {
  const post = (body: string, token: string) =>
    ipnPost(
      new Request("https://nexusgsm.example/api/netopia/ipn", {
        method: "POST",
        body,
        headers: { "verification-token": token },
      }),
    );

  it("status 3 (paid) → capture success + invoice", async () => {
    capture.mockResolvedValue({ changed: true });
    findUnique.mockResolvedValue({ id: "o1", code: "GSM-NETO01" });
    const body = ipnBody(3);

    const res = await post(body, await signIpn(body));

    expect(res.status).toBe(200);
    expect(capture).toHaveBeenCalledWith("GSM-NETO01", "success");
    expect(ensureInvoice).toHaveBeenCalledWith("o1");
  });

  it("status 12 (declined) → capture failure + recovery email", async () => {
    capture.mockResolvedValue({ changed: true });
    findUnique.mockResolvedValue({ id: "o1", code: "GSM-NETO01" });
    const body = ipnBody(12);

    const res = await post(body, await signIpn(body));

    expect(res.status).toBe(200);
    expect(capture).toHaveBeenCalledWith("GSM-NETO01", "failure");
    expect(recoveryEmail).toHaveBeenCalled();
    expect(ensureInvoice).not.toHaveBeenCalled();
  });

  it("intermediate status (15, 3DS pending) → 200, no capture", async () => {
    const body = ipnBody(15);
    const res = await post(body, await signIpn(body));
    expect(res.status).toBe(200);
    expect(capture).not.toHaveBeenCalled();
  });

  it("bad signature → 401, nothing happens", async () => {
    const body = ipnBody(3);
    const res = await post(body, await signIpn(ipnBody(5))); // token/body mismatch
    expect(res.status).toBe(401);
    expect(capture).not.toHaveBeenCalled();
  });
});
