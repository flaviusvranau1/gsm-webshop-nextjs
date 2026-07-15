import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPaymentProvider } from "@/lib/payments";
import { getOrderForCustomer } from "@/lib/services/orders";
import { formatBani } from "@/lib/domain/money";
import { demoPayAction } from "@/app/actions/checkout";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plată simulată (demo)" };

/**
 * Simulated card gateway — stands in for Netopia's hosted payment page.
 * DEMO ONLY: once real Netopia keys exist this page 404s (the real
 * gateway is on Netopia's domain). Owner-scoped like the order page:
 * code + email must both match, so the total/email aren't exposed by the
 * code alone and a stranger can't flip another order's payment state.
 */
export default async function DemoPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; email?: string }>;
}) {
  if (!getPaymentProvider().isDemo) notFound();
  const { code, email } = await searchParams;
  if (!code || !email) notFound();
  const order = await getOrderForCustomer(code, email);
  if (!order || order.paymentMethod !== "CARD") notFound();

  const alreadyPaid = order.paymentStatus === "PLATITA";
  const closed = order.orderStatus === "ANULATA" || order.orderStatus === "RETURNATA";

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="w-full max-w-md rounded-2xl border border-paper/15 bg-ink-soft p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-volt">
          Procesator de plăți — simulare demo
        </p>
        <h1 className="font-display mt-2 text-2xl font-bold text-paper">
          Plată comandă {order.code}
        </h1>
        <p className="mt-1 text-sm text-paper/60">
          Suma este citită din comanda de pe server — exact ca la un procesator real.
        </p>

        <div className="mt-6 rounded-xl border border-paper/10 bg-ink p-4">
          <div className="flex justify-between text-sm text-paper/70">
            <span>Total de plată</span>
            <span className="font-display text-lg font-bold text-paper">
              {formatBani(order.totalBani)}
            </span>
          </div>
          <div className="mt-3 space-y-2 opacity-60">
            <div className="h-9 rounded-md border border-paper/15 bg-ink-soft px-3 py-2 text-xs text-paper/40">
              4242 4242 4242 4242 (card demo)
            </div>
            <div className="flex gap-2">
              <div className="h-9 flex-1 rounded-md border border-paper/15 bg-ink-soft px-3 py-2 text-xs text-paper/40">
                12/29
              </div>
              <div className="h-9 flex-1 rounded-md border border-paper/15 bg-ink-soft px-3 py-2 text-xs text-paper/40">
                123
              </div>
            </div>
          </div>
        </div>

        {closed ? (
          <p className="mt-6 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            Comanda a fost anulată și nu mai poate fi plătită. Pentru detalii sună-ne.
          </p>
        ) : alreadyPaid ? (
          <p className="mt-6 rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
            Comanda este deja plătită. (Reîncărcarea acestei pagini nu o poate plăti de două ori —
            plata este idempotentă.)
          </p>
        ) : (
          <div className="mt-6 flex gap-3">
            <form action={demoPayAction} className="flex-1">
              <input type="hidden" name="code" value={order.code} />
              <input type="hidden" name="outcome" value="success" />
              <button className="w-full rounded-md bg-volt px-4 py-3 text-sm font-bold text-ink hover:bg-volt-deep">
                Plătește {formatBani(order.totalBani)}
              </button>
            </form>
            <form action={demoPayAction} className="flex-1">
              <input type="hidden" name="code" value={order.code} />
              <input type="hidden" name="outcome" value="failure" />
              <button className="w-full rounded-md border border-danger/50 px-4 py-3 text-sm font-bold text-danger hover:bg-danger/10">
                Simulează eșec
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
