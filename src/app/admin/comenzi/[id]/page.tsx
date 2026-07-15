import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import {
  ORDER_TRANSITIONS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/domain/order-status";
import {
  orderAwbAction,
  orderMarkPaidAction,
  orderNoteAction,
  orderPaymentRecoveryAction,
  orderTransitionAction,
} from "@/app/actions/admin";

export const dynamic = "force-dynamic";

/** The primary action = the next logical step, one big button. */
const PRIMARY_NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  NOUA: "CONFIRMATA",
  CONFIRMATA: "IN_PREGATIRE",
  IN_PREGATIRE: "EXPEDIATA",
  EXPEDIATA: "LIVRATA",
};

export default async function AdminOrderDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff();
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: { items: { include: { stockUnits: true } }, user: true },
  });
  if (!order) notFound();

  const status = order.orderStatus as OrderStatus;
  const primaryNext = PRIMARY_NEXT[status];
  const otherTransitions = ORDER_TRANSITIONS[status].filter((t) => t !== primaryNext);

  const card = "rounded-xl border border-paper/10 bg-ink-soft p-5";

  return (
    <>
      <Link href="/admin/comenzi" className="text-xs text-paper/50 hover:text-volt">
        ← Toate comenzile
      </Link>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold text-paper">{order.code}</h1>
        <span className="rounded-sm bg-volt/15 px-2 py-1 text-xs font-bold text-volt">
          {ORDER_STATUS_LABELS[status]}
        </span>
        <span className="rounded-sm bg-paper/10 px-2 py-1 text-xs font-semibold text-paper/70">
          {order.paymentMethod === "RAMBURS" ? "Ramburs" : "Card"} ·{" "}
          {PAYMENT_STATUS_LABELS[order.paymentStatus as PaymentStatus] ?? order.paymentStatus}
        </span>
        {order.invoiceNumber && order.invoiceUrl && (
          <a
            href={order.invoiceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-sm border border-paper/20 px-2 py-1 text-xs font-semibold text-paper/70 hover:border-volt hover:text-volt"
          >
            Factură {order.invoiceSeries} {order.invoiceNumber} ↗
          </a>
        )}
        <span className="text-xs text-paper/40">
          {new Date(order.createdAt).toLocaleString("ro-RO")}
        </span>
      </div>

      {/* Actions: one primary, the rest secondary */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {primaryNext && (
          <form action={orderTransitionAction}>
            <input type="hidden" name="orderId" value={order.id} />
            <input type="hidden" name="from" value={status} />
            <input type="hidden" name="to" value={primaryNext} />
            <button className="rounded-md bg-volt px-5 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep">
              Marchează „{ORDER_STATUS_LABELS[primaryNext]}&rdquo;
            </button>
          </form>
        )}
        {order.paymentMethod === "RAMBURS" && order.paymentStatus === "IN_ASTEPTARE" && (
          <form action={orderMarkPaidAction}>
            <input type="hidden" name="orderId" value={order.id} />
            <button className="rounded-md border border-success/50 px-4 py-2.5 text-sm font-semibold text-success hover:bg-success/10">
              Ramburs încasat
            </button>
          </form>
        )}
        {otherTransitions.map((t) => (
          <form key={t} action={orderTransitionAction}>
            <input type="hidden" name="orderId" value={order.id} />
            <input type="hidden" name="from" value={status} />
            <input type="hidden" name="to" value={t} />
            <button
              className={`rounded-md border px-4 py-2.5 text-sm font-semibold ${
                t === "ANULATA" || t === "RETURNATA"
                  ? "border-danger/50 text-danger hover:bg-danger/10"
                  : "border-paper/20 text-paper/70 hover:border-volt hover:text-volt"
              }`}
            >
              {t === "ANULATA" ? "Anulează (stocul revine)" : ORDER_STATUS_LABELS[t]}
            </button>
          </form>
        ))}
        <Link
          href={`/factura/${order.code}?email=${encodeURIComponent(order.email)}`}
          target="_blank"
          className="rounded-md border border-paper/20 px-4 py-2.5 text-sm font-semibold text-paper/70 hover:border-volt hover:text-volt"
        >
          Factura ↗
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Items */}
        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">Produse</h2>
          <ul className="mt-2 divide-y divide-paper/5 text-sm">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between py-2">
                <div>
                  <p className="text-paper/80">
                    {i.quantity} × {i.titleSnapshot}
                    {i.variantSnapshot && <span className="text-paper/50"> ({i.variantSnapshot})</span>}
                  </p>
                  {i.stockUnits.length > 0 && (
                    <p className="text-xs text-paper/40">
                      IMEI: {i.stockUnits.map((u) => u.imei).join(", ")}
                    </p>
                  )}
                </div>
                <span className="font-semibold text-paper">
                  {formatBani(i.unitPriceBani * i.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-paper/10 pt-3 text-sm text-paper/70">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBani(order.subtotalBani)}</dd></div>
            <div className="flex justify-between"><dt>Livrare</dt><dd>{formatBani(order.shippingBani)}</dd></div>
            {order.codFeeBani > 0 && (
              <div className="flex justify-between"><dt>Taxă ramburs</dt><dd>{formatBani(order.codFeeBani)}</dd></div>
            )}
            {order.discountBani > 0 && (
              <div className="flex justify-between text-success">
                <dt>Reducere ({order.couponCode})</dt><dd>-{formatBani(order.discountBani)}</dd>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-paper">
              <dt>Total</dt><dd>{formatBani(order.totalBani)}</dd>
            </div>
          </dl>
        </section>

        {/* Customer + notes */}
        <aside className="space-y-4">
          <div className={card}>
            <h2 className="font-display text-base font-bold text-paper">Client</h2>
            <p className="mt-1 text-sm text-paper/80">
              {order.firstName} {order.lastName}
              {order.user && <span className="ml-1 rounded-sm bg-volt/15 px-1 text-[10px] font-bold text-volt">CONT</span>}
            </p>
            <a href={`tel:${order.phone}`} className="block text-sm font-semibold text-volt">
              {order.phone} (sună)
            </a>
            <p className="text-sm text-paper/60">{order.email}</p>
            <p className="mt-2 text-xs text-paper/50">
              {order.shippingMethod === "RIDICARE_MAGAZIN"
                ? "Ridicare din magazin"
                : order.shippingMethod === "EASYBOX"
                  ? `Easybox: ${order.easyboxNote}`
                  : `${order.shipStreet}, ${order.shipCity}, ${order.shipCounty} ${order.shipZip}`}
            </p>
            {order.billingType === "PJ" && (
              <p className="mt-2 rounded-md bg-paper/5 px-2 py-1 text-xs text-paper/60">
                Facturare firmă: {order.companyName} · CUI RO{order.companyCui}
              </p>
            )}
            {order.customerNote && (
              <p className="mt-2 rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">
                Mențiune client: {order.customerNote}
              </p>
            )}
          </div>

          {order.shippingMethod !== "RIDICARE_MAGAZIN" && (
            <div className={card}>
              <h2 className="font-display text-base font-bold text-paper">Expediere (AWB)</h2>
              <p className="mt-1 text-xs text-paper/40">
                Completează înainte de „Expediată” — AWB-ul pleacă automat în emailul clientului.
              </p>
              <form action={orderAwbAction} className="mt-2 space-y-2">
                <input type="hidden" name="orderId" value={order.id} />
                <select
                  name="awbCourier"
                  defaultValue={order.awbCourier}
                  className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
                >
                  <option value="">— curier —</option>
                  {["Fan Courier", "Sameday", "Cargus", "DPD", "GLS"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  name="awbNumber"
                  defaultValue={order.awbNumber}
                  placeholder="număr AWB"
                  className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
                />
                <button className="rounded-md border border-paper/20 px-3 py-1.5 text-xs font-semibold text-paper/70 hover:border-volt hover:text-volt">
                  Salvează AWB
                </button>
              </form>
            </div>
          )}

          {order.paymentMethod === "CARD" && order.paymentStatus === "ESUATA" && (
            <div className={`${card} border-danger/30`}>
              <h2 className="font-display text-base font-bold text-danger">Plată eșuată</h2>
              <p className="mt-1 text-xs text-paper/50">
                Clientul a primit automat un link de reîncercare. Îl poți retrimite:
              </p>
              <form action={orderPaymentRecoveryAction} className="mt-2">
                <input type="hidden" name="orderId" value={order.id} />
                <button className="rounded-md border border-danger/50 px-3 py-1.5 text-xs font-bold text-danger hover:bg-danger/10">
                  Retrimite linkul de plată
                </button>
              </form>
            </div>
          )}

          <div className={card}>
            <h2 className="font-display text-base font-bold text-paper">Notiță internă</h2>
            <form action={orderNoteAction} className="mt-2">
              <input type="hidden" name="orderId" value={order.id} />
              <textarea
                name="internalNote"
                rows={3}
                defaultValue={order.internalNote}
                placeholder="vizibilă doar echipei"
                className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
              />
              <button className="mt-2 rounded-md border border-paper/20 px-3 py-1.5 text-xs font-semibold text-paper/70 hover:border-volt hover:text-volt">
                Salvează notița
              </button>
            </form>
          </div>
        </aside>
      </div>
    </>
  );
}
