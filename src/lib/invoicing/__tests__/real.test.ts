import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __resetOblioTokenCache,
  buildOblioClient,
  buildOblioProducts,
  oblioInvoicingProvider,
} from "../real";
import { getInvoicingProvider } from "../index";
import type { InvoiceOrder } from "../types";

/**
 * Wire-contract tests for the Oblio adapter (mocked fetch): token flow +
 * caching, PF/PJ client mapping, bani→lei line building (discount BEFORE
 * transport — discountAllAbove must not eat the shipping fee), e-Factura
 * call, and Oblio's in-body error signaling. Live API: go-live smoke.
 */

const order: InvoiceOrder = {
  code: "GSM-TEST01",
  email: "client@example.com",
  firstName: "Ion",
  lastName: "Pop",
  billingType: "PF",
  companyName: "",
  companyCui: "",
  companyRegCom: "",
  companyAddress: "",
  shipStreet: "Str. Lungă 10",
  shipCity: "Bistrița",
  shipCounty: "Bistrița-Năsăud",
  discountBani: 5000,
  couponCode: "SALUT10",
  shippingBani: 1990,
  codFeeBani: 500,
  items: [
    { titleSnapshot: "iPhone 13", variantSnapshot: "128GB · Alb", quantity: 1, unitPriceBani: 214900 },
    { titleSnapshot: "Folie sticlă", variantSnapshot: "", quantity: 2, unitPriceBani: 2450 },
  ],
};

const tokenResponse = () =>
  new Response(JSON.stringify({ access_token: "tok_1", expires_in: "3600" }), { status: 200 });

const invoiceResponse = () =>
  new Response(
    JSON.stringify({
      status: 200,
      statusMessage: "Success",
      data: { seriesName: "FCT", number: "0042", link: "https://www.oblio.eu/utils/show_file/?x=1" },
    }),
    { status: 200 },
  );

describe("buildOblioProducts", () => {
  it("maps bani→lei gross lines and appends discount before transport/ramburs", () => {
    const p = buildOblioProducts(order);
    expect(p.map((x) => x.name)).toEqual([
      "iPhone 13 (128GB · Alb)",
      "Folie sticlă",
      "Discount (cupon SALUT10)",
      "Transport",
      "Taxă ramburs",
    ]);
    expect(p[0]).toMatchObject({ price: 2149, quantity: 1, vatIncluded: 1, vatPercentage: 21, save: 0 });
    expect(p[1]).toMatchObject({ price: 24.5, quantity: 2 });
    expect(p[2]).toMatchObject({ discount: 50, discountType: "valoric", discountAllAbove: 1 });
    expect(p[3]).toMatchObject({ price: 19.9, productType: "Serviciu" });
    expect(p[4]).toMatchObject({ price: 5 });
  });

  it("omits zero lines (no discount, free shipping, no COD)", () => {
    const p = buildOblioProducts({ ...order, discountBani: 0, shippingBani: 0, codFeeBani: 0 });
    expect(p).toHaveLength(2);
  });
});

describe("buildOblioClient", () => {
  it("PF: person name + address, NO cif field (Oblio fills 13 zeros for SPV)", () => {
    const c = buildOblioClient(order);
    expect(c).toMatchObject({ name: "Ion Pop", city: "Bistrița", state: "Bistrița-Năsăud" });
    expect(c).not.toHaveProperty("cif");
  });

  it("PJ: company name + CUI + Reg. Com.", () => {
    const c = buildOblioClient({
      ...order,
      billingType: "PJ",
      companyName: "FIRMA SRL",
      companyCui: "RO12345678",
      companyRegCom: "J06/123/2020",
      companyAddress: "Str. Firmei 1, Bistrița",
    });
    expect(c).toMatchObject({ name: "FIRMA SRL", cif: "RO12345678", rc: "J06/123/2020" });
  });
});

describe("oblioInvoicingProvider", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("OBLIO_EMAIL", "shop@example.com");
    vi.stubEnv("OBLIO_API_SECRET", "secret_1");
    vi.stubEnv("OBLIO_CIF", "RO99999999");
    vi.stubEnv("OBLIO_SERIES", "FCT");
    fetchMock.mockReset();
    __resetOblioTokenCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("authorizes form-urlencoded, then POSTs the invoice with bearer token", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(invoiceResponse());

    const issued = await oblioInvoicingProvider.issueInvoice(order);

    const [authUrl, authInit] = fetchMock.mock.calls[0];
    expect(authUrl).toBe("https://www.oblio.eu/api/authorize/token");
    expect(String(authInit.body)).toContain("client_id=shop%40example.com");

    const [invUrl, invInit] = fetchMock.mock.calls[1];
    expect(invUrl).toBe("https://www.oblio.eu/api/docs/invoice");
    expect(invInit.headers.Authorization).toBe("Bearer tok_1");
    const body = JSON.parse(invInit.body);
    expect(body).toMatchObject({
      cif: "RO99999999",
      seriesName: "FCT",
      idempotencyKey: "GSM-TEST01",
    });
    expect(body.products).toHaveLength(5);

    expect(issued).toEqual({
      series: "FCT",
      number: "0042",
      url: "https://www.oblio.eu/utils/show_file/?x=1",
    });
  });

  it("caches the token across calls (one auth for two invoices)", async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse())
      .mockResolvedValueOnce(invoiceResponse())
      .mockResolvedValueOnce(invoiceResponse());

    await oblioInvoicingProvider.issueInvoice(order);
    await oblioInvoicingProvider.issueInvoice(order);

    const authCalls = fetchMock.mock.calls.filter(([u]) => String(u).includes("/authorize/token"));
    expect(authCalls).toHaveLength(1);
  });

  it("throws on Oblio's in-body error even when HTTP is 200", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(
      new Response(JSON.stringify({ status: 400, statusMessage: "Seria nu exista", data: {} }), {
        status: 200,
      }),
    );
    await expect(oblioInvoicingProvider.issueInvoice(order)).rejects.toThrow(/Seria nu exista/);
  });

  it("sendToSpv posts series+number to the einvoice endpoint", async () => {
    fetchMock.mockResolvedValueOnce(tokenResponse()).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 200,
          statusMessage: "Success",
          data: { text: "e-Factura trimisa cu succes in SPV.", sent: true, code: 0 },
        }),
        { status: 200 },
      ),
    );

    const res = await oblioInvoicingProvider.sendToSpv({ series: "FCT", number: "0042" });

    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe("https://www.oblio.eu/api/docs/einvoice");
    expect(JSON.parse(init.body)).toEqual({ cif: "RO99999999", seriesName: "FCT", number: "0042" });
    expect(res).toEqual({ sent: true, message: "e-Factura trimisa cu succes in SPV." });
  });

  it("factory: Oblio only activates when EMAIL+SECRET+CIF all exist", () => {
    expect(getInvoicingProvider().isDemo).toBe(false);
    vi.stubEnv("OBLIO_CIF", "");
    expect(getInvoicingProvider().isDemo).toBe(true);
  });
});
