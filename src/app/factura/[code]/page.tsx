import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { site } from "@/config/site";
import { getOrderForCustomer } from "@/lib/services/orders";
import { formatBani, netFromGross, vatFromGross } from "@/lib/domain/money";
import { PrintButton } from "@/components/PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Factură" };

/**
 * Demo invoice — print-friendly HTML (Ctrl+P → PDF). At go-live the
 * invoicing seam issues the real document through Oblio (with automatic
 * e-Factura/SPV submission) and this page links to that PDF instead.
 * Owner-scoped: code + email both required, like the order page.
 */
export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ email?: string }>;
}) {
  const { code } = await params;
  const { email } = await searchParams;
  if (!email) notFound();
  const order = await getOrderForCustomer(code, email);
  if (!order) notFound();

  // Once a REAL invoice is issued (Oblio, absolute URL), that PDF is the
  // fiscal document — send the customer straight to it.
  if (order.invoiceUrl && /^https?:\/\//.test(order.invoiceUrl)) {
    redirect(order.invoiceUrl);
  }

  // Otherwise show the demo document. If an invoice record exists, use its
  // stored series+number so this page and the admin chip never disagree.
  const invoiceNo =
    order.invoiceSeries && order.invoiceNumber
      ? `${order.invoiceSeries} ${order.invoiceNumber}`
      : `DEMO-${order.code.replace("GSM-", "")}`;
  const issueDate = new Date(order.createdAt).toLocaleDateString("ro-RO");

  return (
    <main className="mx-auto max-w-3xl bg-white p-8 text-black print:p-0" style={{ background: "#fff" }}>
      <style>{`html, body { background: #fff !important; }`}</style>

      <div className="flex items-start justify-between border-b-2 border-black pb-4">
        <div>
          <h1 className="text-2xl font-bold">FACTURĂ {invoiceNo}</h1>
          <p className="text-sm">Data emiterii: {issueDate}</p>
          <p className="mt-1 inline-block rounded bg-yellow-200 px-2 py-0.5 text-xs font-bold">
            DOCUMENT DEMONSTRATIV — nu este document fiscal
          </p>
        </div>
        <div className="text-right text-sm">
          <p className="font-bold">{site.legalName}</p>
          <p>CUI: {site.cui} · {site.regCom}</p>
          <p>{site.address.street}, {site.address.city}</p>
          <p>{site.phone}</p>
        </div>
      </div>

      <div className="mt-4 text-sm">
        <p className="font-bold">Cumpărător:</p>
        {order.billingType === "PJ" ? (
          <>
            <p>{order.companyName}</p>
            <p>CUI: RO{order.companyCui} {order.companyRegCom && `· ${order.companyRegCom}`}</p>
            {order.companyAddress && <p>{order.companyAddress}</p>}
          </>
        ) : (
          <>
            <p>{order.firstName} {order.lastName}</p>
            <p className="text-xs text-gray-600">
              CIF: 0000000000000 (persoană fizică — conform regulilor e-Factura B2C)
            </p>
          </>
        )}
        <p>{order.email} · {order.phone}</p>
      </div>

      <table className="mt-6 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-black text-left">
            <th className="py-2">Produs / serviciu</th>
            <th className="py-2 text-center">Cant.</th>
            <th className="py-2 text-right">Preț unitar (cu TVA)</th>
            <th className="py-2 text-right">Valoare</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id} className="border-b border-gray-300">
              <td className="py-2">
                {i.titleSnapshot}
                {i.variantSnapshot && <span className="text-gray-600"> ({i.variantSnapshot})</span>}
              </td>
              <td className="py-2 text-center">{i.quantity}</td>
              <td className="py-2 text-right">{formatBani(i.unitPriceBani)}</td>
              <td className="py-2 text-right">{formatBani(i.unitPriceBani * i.quantity)}</td>
            </tr>
          ))}
          {order.shippingBani > 0 && (
            <tr className="border-b border-gray-300">
              <td className="py-2">Transport</td>
              <td className="py-2 text-center">1</td>
              <td className="py-2 text-right">{formatBani(order.shippingBani)}</td>
              <td className="py-2 text-right">{formatBani(order.shippingBani)}</td>
            </tr>
          )}
          {order.codFeeBani > 0 && (
            <tr className="border-b border-gray-300">
              <td className="py-2">Taxă ramburs</td>
              <td className="py-2 text-center">1</td>
              <td className="py-2 text-right">{formatBani(order.codFeeBani)}</td>
              <td className="py-2 text-right">{formatBani(order.codFeeBani)}</td>
            </tr>
          )}
          {order.discountBani > 0 && (
            <tr className="border-b border-gray-300">
              <td className="py-2">Reducere ({order.couponCode})</td>
              <td className="py-2 text-center">1</td>
              <td className="py-2 text-right">-{formatBani(order.discountBani)}</td>
              <td className="py-2 text-right">-{formatBani(order.discountBani)}</td>
            </tr>
          )}
        </tbody>
      </table>

      <div className="mt-4 ml-auto w-64 text-sm">
        <div className="flex justify-between">
          <span>Bază impozabilă:</span>
          <span>{formatBani(netFromGross(order.totalBani))}</span>
        </div>
        <div className="flex justify-between">
          <span>TVA 21%:</span>
          <span>{formatBani(vatFromGross(order.totalBani))}</span>
        </div>
        <div className="mt-1 flex justify-between border-t-2 border-black pt-1 text-base font-bold">
          <span>TOTAL:</span>
          <span>{formatBani(order.totalBani)}</span>
        </div>
      </div>

      <p className="mt-8 text-xs text-gray-500">
        Plată: {order.paymentMethod === "RAMBURS" ? "ramburs la livrare" : "card online"}
        {order.paymentStatus === "PLATITA" && " — încasată"}. Comanda: {order.code}.
      </p>

      <PrintButton />
    </main>
  );
}
