import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCartSummary } from "@/lib/services/cart";
import { getShippingConfig } from "@/lib/services/settings";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import { CheckoutForm } from "./CheckoutForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Finalizează comanda" };

export default async function CheckoutPage() {
  // Independent reads run in parallel; only the prefill user lookup
  // depends on the session.
  const [summary, config, session] = await Promise.all([
    getCartSummary(),
    getShippingConfig(),
    getSession(),
  ]);
  if (summary.lines.length === 0) redirect("/cos");

  // Logged-in customers get their saved data prefilled — no retyping.
  const user = session ? await db.user.findUnique({ where: { id: session.uid } }) : null;
  const prefill = user
    ? {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        shipStreet: user.addrStreet,
        shipCity: user.addrCity,
        shipCounty: user.addrCounty,
        shipZip: user.addrZip,
      }
    : null;

  return (
    <>
      <Navbar />
      <main className="container-x py-8">
        <h1 className="font-display text-3xl font-bold text-paper">Finalizează comanda</h1>

        {/* Order lines recap */}
        <div className="mt-4 rounded-xl border border-paper/10 bg-ink-soft p-4">
          <ul className="space-y-1 text-sm text-paper/70">
            {summary.lines.map((l) => (
              <li key={l.itemId} className="flex justify-between">
                <span>
                  {l.quantity} × {l.title}
                  {l.variantLabel ? ` (${l.variantLabel})` : ""}
                </span>
                <span className="font-semibold text-paper">
                  {formatBani(l.unitPriceBani * l.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/cos" className="mt-2 inline-block text-xs text-volt hover:underline">
            ← Modifică coșul
          </Link>
        </div>

        <div className="mt-6">
          <CheckoutForm subtotalBani={summary.subtotalBani} config={config} prefill={prefill} />
        </div>
      </main>
      <Footer />
    </>
  );
}
