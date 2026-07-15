import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/domain/order-status";
import { logoutAction } from "@/app/actions/auth";
import { ProfileForm } from "./ProfileForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contul meu" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ bunvenit?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/cont/login");
  const { bunvenit } = await searchParams;

  const user = await db.user.findUnique({
    where: { id: session.uid },
    include: {
      orders: { orderBy: { createdAt: "desc" }, include: { items: true } },
      wishlist: {
        include: {
          product: {
            include: {
              images: { orderBy: { sortOrder: "asc" }, take: 1 },
              variants: { orderBy: { priceBani: "asc" }, take: 1 },
            },
          },
        },
      },
    },
  });
  if (!user) redirect("/cont/login");

  return (
    <>
      <Navbar />
      <main className="container-x py-8">
        {bunvenit && (
          <p className="mb-4 rounded-md border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
            ✓ Contul tău a fost creat. Bine ai venit!
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold text-paper">
            Salut, {user.firstName || user.email}!
          </h1>
          <form action={logoutAction}>
            <button className="rounded-md border border-paper/15 px-3 py-1.5 text-sm text-paper/70 hover:border-danger hover:text-danger">
              Deconectare
            </button>
          </form>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
          {/* Orders */}
          <section>
            <h2 className="font-display text-lg font-bold text-paper">Comenzile mele</h2>
            {user.orders.length === 0 ? (
              <p className="mt-3 text-sm text-paper/60">
                Nu ai comenzi încă.{" "}
                <Link href="/c/telefoane" className="text-volt hover:underline">
                  Vezi telefoanele →
                </Link>
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {user.orders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/comanda/${o.code}?email=${encodeURIComponent(o.email)}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper/10 bg-ink-soft p-4 hover:border-volt/50"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-paper">{o.code}</p>
                      <p className="text-xs text-paper/50">
                        {new Date(o.createdAt).toLocaleDateString("ro-RO")} ·{" "}
                        {(() => {
                          const n = o.items.reduce((s, i) => s + i.quantity, 0);
                          return `${n} ${n === 1 ? "produs" : "produse"}`;
                        })()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-sm bg-volt/15 px-2 py-1 text-xs font-semibold text-volt">
                        {ORDER_STATUS_LABELS[o.orderStatus as OrderStatus] ?? o.orderStatus}
                      </span>
                      <span className="font-display text-sm font-bold text-paper">
                        {formatBani(o.totalBani)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Profile + wishlist */}
          <aside className="space-y-6">
            <div className="rounded-xl border border-paper/10 bg-ink-soft p-5">
              <h2 className="font-display text-lg font-bold text-paper">Profil</h2>
              <dl className="mt-2 space-y-1 text-sm text-paper/70">
                <p>{user.firstName} {user.lastName}</p>
                <p>{user.email}</p>
                <p>{user.phone}</p>
                {user.addrStreet && (
                  <p className="text-paper/50">
                    {user.addrStreet}, {user.addrCity}, {user.addrCounty}
                  </p>
                )}
              </dl>
              <p className="mt-2 text-[11px] text-paper/40">
                Datele se completează automat la următoarea comandă.
              </p>
              <ProfileForm user={user} />
            </div>

            <div className="rounded-xl border border-paper/10 bg-ink-soft p-5">
              <h2 className="font-display text-lg font-bold text-paper">
                Favorite ({user.wishlist.length})
              </h2>
              {user.wishlist.length === 0 ? (
                <p className="mt-2 text-sm text-paper/50">
                  Apasă ♡ pe orice produs ca să-l salvezi aici.
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {user.wishlist.map((w) => (
                    <li key={w.id}>
                      <Link
                        href={`/p/${w.product.slug}`}
                        className="flex items-center gap-3 rounded-md p-1 hover:bg-ink"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={w.product.images[0]?.url ?? "/images/products/placeholder.svg"}
                          alt={w.product.title}
                          className="h-10 w-10 rounded object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-paper">{w.product.title}</p>
                          <p className="text-xs text-paper/50">
                            {w.product.variants[0] ? formatBani(w.product.variants[0].priceBani) : ""}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
