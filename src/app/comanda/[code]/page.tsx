import Link from "next/link";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getOrderForCustomer } from "@/lib/services/orders";
import { formatBani } from "@/lib/domain/money";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/domain/order-status";
import { createAccountFromOrderAction } from "@/app/actions/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Comanda ta" };

/**
 * Guest order view — owner-scoped: requires BOTH the order code (URL) and
 * the matching email (query or lookup form). Knowing just the code shows
 * nothing.
 */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ email?: string; plata?: string }>;
}) {
  const { code } = await params;
  const { email, plata } = await searchParams;

  const order = email ? await getOrderForCustomer(code, email) : null;
  const accountExists = order
    ? Boolean(
        (await db.user.findUnique({ where: { email: order.email } }))?.passwordHash,
      )
    : false;

  return (
    <>
      <Navbar />
      <main className="container-x py-8">
        {!order ? (
          <div className="mx-auto max-w-md rounded-xl border border-paper/10 bg-ink-soft p-6">
            <h1 className="font-display text-xl font-bold text-paper">Caută comanda</h1>
            <p className="mt-1 text-sm text-paper/60">
              Introdu emailul folosit la comandă pentru a vedea statusul{" "}
              <span className="font-semibold text-paper">{code}</span>.
            </p>
            <form method="get" className="mt-4 flex gap-2">
              <input
                type="email"
                name="email"
                required
                placeholder="emailul comenzii"
                className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
              />
              <button className="rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep">
                Caută
              </button>
            </form>
            {email && (
              <p className="mt-3 text-xs text-danger">
                Nu am găsit nicio comandă {code} pentru acest email.
              </p>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-2xl">
            {plata === "success" && (
              <p className="mb-4 rounded-md border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
                ✓ Plata a fost înregistrată. Mulțumim!
              </p>
            )}
            {plata === "failure" && (
              <p className="mb-4 rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
                Plata a eșuat (simulare). Comanda rămâne înregistrată — poți încerca din nou sau
                alegi ramburs contactând magazinul.
              </p>
            )}

            <div className="rounded-xl border border-paper/10 bg-ink-soft p-6">
              <p className="text-xs uppercase tracking-widest text-volt">Comandă înregistrată</p>
              <h1 className="font-display mt-1 text-3xl font-bold text-paper">{order.code}</h1>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="rounded-sm bg-volt/15 px-2 py-1 font-semibold text-volt">
                  {ORDER_STATUS_LABELS[order.orderStatus as OrderStatus] ?? order.orderStatus}
                </span>
                <span className="rounded-sm bg-paper/10 px-2 py-1 font-semibold text-paper/70">
                  {order.paymentMethod === "RAMBURS" ? "Plată la livrare" : "Plată cu cardul"}
                  {order.paymentStatus === "PLATITA" && " — plătită"}
                  {order.paymentStatus === "ESUATA" && " — plată eșuată"}
                </span>
              </div>

              {/* Visual progress timeline (hidden for cancelled/returned) */}
              {!["ANULATA", "RETURNATA"].includes(order.orderStatus) && (
                <div className="mt-5 border-t border-paper/10 pt-4">
                  <ol className="flex items-center gap-0">
                    {(["NOUA", "CONFIRMATA", "IN_PREGATIRE", "EXPEDIATA", "LIVRATA"] as const).map(
                      (step, i, steps) => {
                        const currentIdx = steps.indexOf(order.orderStatus as (typeof steps)[number]);
                        const reached = i <= currentIdx;
                        return (
                          <li key={step} className="flex flex-1 items-center last:flex-none">
                            <div className="flex flex-col items-center">
                              <span
                                className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ${
                                  reached ? "bg-volt text-ink" : "bg-paper/10 text-paper/40"
                                }`}
                              >
                                {reached ? "✓" : i + 1}
                              </span>
                              <span className={`mt-1 hidden text-[9px] uppercase sm:block ${reached ? "text-volt" : "text-paper/30"}`}>
                                {ORDER_STATUS_LABELS[step]}
                              </span>
                            </div>
                            {i < steps.length - 1 && (
                              <span className={`mx-1 h-0.5 flex-1 ${i < currentIdx ? "bg-volt" : "bg-paper/10"}`} />
                            )}
                          </li>
                        );
                      },
                    )}
                  </ol>
                  {order.awbNumber && (
                    <p className="mt-3 text-xs text-paper/50">
                      AWB: <span className="font-mono font-semibold text-paper">{order.awbNumber}</span>
                      {order.awbCourier && ` · ${order.awbCourier}`}
                    </p>
                  )}
                </div>
              )}

              <ul className="mt-5 space-y-2 border-t border-paper/10 pt-4 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between text-paper/70">
                    <span>
                      {item.quantity} × {item.titleSnapshot}
                      {item.variantSnapshot ? ` (${item.variantSnapshot})` : ""}
                    </span>
                    <span className="font-semibold text-paper">
                      {formatBani(item.unitPriceBani * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-4 space-y-1 border-t border-paper/10 pt-3 text-sm text-paper/70">
                <div className="flex justify-between">
                  <dt>Subtotal</dt>
                  <dd>{formatBani(order.subtotalBani)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Livrare</dt>
                  <dd>{order.shippingBani === 0 ? "Gratuit" : formatBani(order.shippingBani)}</dd>
                </div>
                {order.codFeeBani > 0 && (
                  <div className="flex justify-between">
                    <dt>Taxă ramburs</dt>
                    <dd>{formatBani(order.codFeeBani)}</dd>
                  </div>
                )}
                {order.discountBani > 0 && (
                  <div className="flex justify-between text-success">
                    <dt>Reducere ({order.couponCode})</dt>
                    <dd>-{formatBani(order.discountBani)}</dd>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-base font-bold text-paper">
                  <dt>Total</dt>
                  <dd>{formatBani(order.totalBani)}</dd>
                </div>
              </dl>

              <p className="mt-4 text-xs text-paper/40">
                Confirmarea și factura sosesc pe {order.email}. Pentru orice întrebare:
                07XX XXX XXX.
              </p>
              <p className="mt-2 text-xs">
                <Link
                  href={`/factura/${order.code}?email=${encodeURIComponent(order.email)}`}
                  className="text-volt hover:underline"
                >
                  Vezi factura →
                </Link>
              </p>
            </div>

            {!accountExists && (
              <div className="mt-4 rounded-xl border border-volt/30 bg-volt/5 p-5">
                <p className="font-display text-sm font-bold text-paper">
                  Urmărește-ți comanda mai ușor
                </p>
                <p className="mt-1 text-sm text-paper/60">
                  Creează-ți cont cu un singur click — folosim datele deja completate, tu doar îți
                  alegi parola. (Același buton îl primești și pe email.)
                </p>
                <form action={createAccountFromOrderAction} className="mt-3">
                  <input type="hidden" name="code" value={order.code} />
                  <input type="hidden" name="email" value={order.email} />
                  <button className="rounded-md bg-volt px-4 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep">
                    Creează-ți cont
                  </button>
                </form>
              </div>
            )}

            <div className="mt-4 text-center">
              <Link href="/" className="text-sm text-volt hover:underline">
                ← Înapoi la magazin
              </Link>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
