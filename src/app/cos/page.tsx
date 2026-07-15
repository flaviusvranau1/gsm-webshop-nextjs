import Link from "next/link";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCartCrossSell, getCartSummary } from "@/lib/services/cart";
import { getShippingConfig } from "@/lib/services/settings";
import { removeItemAction, setQuantityAction, addToCartAction } from "@/app/actions/cart";
import { formatBani } from "@/lib/domain/money";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Coșul tău" };

export default async function CartPage() {
  const summary = await getCartSummary();
  // Cross-sell needs the summary; the LIVE shipping settings (owner edits
  // them in /admin/setari) don't — run them in parallel.
  const [crossSell, shippingConfig] = await Promise.all([
    getCartCrossSell(summary),
    getShippingConfig(),
  ]);
  const freeShippingGap = shippingConfig.freeShippingThresholdBani - summary.subtotalBani;

  return (
    <>
      <Navbar />
      <main className="container-x py-8">
        <h1 className="font-display text-3xl font-bold text-paper">Coșul tău</h1>

        {summary.lines.length === 0 ? (
          <div className="mt-10 rounded-xl border border-paper/10 bg-ink-soft p-10 text-center">
            <p className="text-paper/60">Coșul este gol deocamdată.</p>
            <Link
              href="/c/telefoane"
              className="mt-4 inline-block rounded-md bg-volt px-5 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep"
            >
              Vezi telefoanele
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
            {/* Lines */}
            <div className="space-y-3">
              {summary.lines.map((l) => (
                <div
                  key={l.itemId}
                  className="flex gap-4 rounded-xl border border-paper/10 bg-ink-soft p-4"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={l.imageUrl ?? "/images/products/placeholder.svg"}
                    alt={l.title}
                    className="h-20 w-20 shrink-0 rounded-lg object-cover"
                  />
                  <div className="flex flex-1 flex-col">
                    <Link href={`/p/${l.slug}`} className="font-display text-sm font-semibold text-paper hover:text-volt">
                      {l.title}
                    </Link>
                    {l.variantLabel && (
                      <p className="text-xs text-paper/50">{l.variantLabel}</p>
                    )}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-1">
                        <form action={setQuantityAction}>
                          <input type="hidden" name="itemId" value={l.itemId} />
                          <input type="hidden" name="quantity" value={l.quantity - 1} />
                          <button
                            className="h-7 w-7 rounded-md border border-paper/15 text-paper/70 hover:border-volt hover:text-volt"
                            aria-label="Scade cantitatea"
                          >
                            −
                          </button>
                        </form>
                        <span className="w-8 text-center text-sm text-paper">{l.quantity}</span>
                        <form action={setQuantityAction}>
                          <input type="hidden" name="itemId" value={l.itemId} />
                          <input type="hidden" name="quantity" value={l.quantity + 1} />
                          <button
                            disabled={l.quantity >= l.available}
                            className="h-7 w-7 rounded-md border border-paper/15 text-paper/70 hover:border-volt hover:text-volt disabled:opacity-30"
                            aria-label="Crește cantitatea"
                          >
                            +
                          </button>
                        </form>
                        {l.quantity >= l.available && (
                          <span className="ml-2 text-[11px] text-warning">stoc maxim</span>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-display text-sm font-bold text-paper">
                          {formatBani(l.unitPriceBani * l.quantity)}
                        </span>
                        <form action={removeItemAction}>
                          <input type="hidden" name="itemId" value={l.itemId} />
                          <button className="text-xs text-paper/40 underline hover:text-danger">
                            Șterge
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Summary */}
            <aside className="h-fit rounded-xl border border-paper/10 bg-ink-soft p-5">
              <h2 className="font-display text-lg font-bold text-paper">Sumar</h2>
              <div className="mt-3 flex justify-between text-sm text-paper/70">
                <span>
                  Subtotal ({summary.itemCount} {summary.itemCount === 1 ? "produs" : "produse"})
                </span>
                <span className="font-semibold text-paper">{formatBani(summary.subtotalBani)}</span>
              </div>
              <p className="mt-2 text-xs text-paper/40">
                Livrarea se calculează la finalizarea comenzii (curier, easybox sau ridicare
                gratuită din magazin).
              </p>
              {freeShippingGap > 0 ? (
                <p className="mt-2 rounded-md bg-volt/10 px-2 py-1.5 text-xs text-volt">
                  Mai adaugă {formatBani(freeShippingGap)} și ai livrare gratuită prin curier.
                </p>
              ) : (
                <p className="mt-2 rounded-md bg-success/10 px-2 py-1.5 text-xs text-success">
                  Ai livrare gratuită prin curier. 🎉
                </p>
              )}
              <Link
                href="/checkout"
                className="mt-4 block rounded-md bg-volt px-5 py-3 text-center text-sm font-bold text-ink hover:bg-volt-deep"
              >
                Finalizează comanda
              </Link>
              <p className="mt-2 text-center text-[11px] text-paper/40">
                Plată ramburs sau cu cardul · Retur în 14 zile
              </p>
            </aside>
          </div>
        )}

        {/* Cross-sell */}
        {crossSell.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-xl font-bold text-paper">
              Protejează-ți telefonul din coș
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              {crossSell.map((p) => {
                const v = p.variants[0];
                return (
                  <div key={p.id} className="flex flex-col rounded-xl border border-paper/10 bg-ink-soft p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.images[0]?.url ?? "/images/products/placeholder.svg"}
                      alt={p.title}
                      className="mb-3 aspect-square w-full rounded-lg object-cover"
                    />
                    <Link href={`/p/${p.slug}`} className="font-display text-sm font-semibold text-paper hover:text-volt">
                      {p.title}
                    </Link>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <span className="text-sm font-bold text-paper">
                        {v ? formatBani(v.priceBani) : ""}
                      </span>
                      {v && (
                        <form action={addToCartAction}>
                          <input type="hidden" name="variantId" value={v.id} />
                          <button className="rounded-md bg-volt px-3 py-1.5 text-xs font-bold text-ink hover:bg-volt-deep">
                            + Adaugă
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
