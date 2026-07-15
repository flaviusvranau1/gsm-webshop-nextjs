import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ProductCard } from "@/components/ProductCard";
import { searchProducts } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Căutare" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const results = query.length >= 2 ? await searchProducts(query) : [];

  return (
    <>
      <Navbar />
      <main className="container-x py-8">
        <h1 className="font-display text-3xl font-bold text-paper">
          {query ? (
            <>
              Rezultate pentru „<span className="text-volt">{query}</span>”
            </>
          ) : (
            "Caută în magazin"
          )}
        </h1>

        <form action="/cautare" method="get" className="mt-4 flex max-w-xl gap-2">
          <input
            name="q"
            defaultValue={query}
            placeholder="ex: iPhone 15, husă, încărcător…"
            autoFocus
            className="w-full rounded-md border border-paper/15 bg-ink-soft px-4 py-3 text-sm text-paper placeholder:text-paper/30 focus:border-volt focus:outline-none"
          />
          <button className="rounded-md bg-volt px-5 py-3 text-sm font-bold text-ink hover:bg-volt-deep">
            Caută
          </button>
        </form>

        {query.length >= 2 && (
          <p className="mt-3 text-sm text-paper/50">
            {results.length === 0
              ? "Niciun produs găsit. Încearcă alt cuvânt sau sună-ne — poate îl aducem la comandă."
              : `${results.length} ${results.length === 1 ? "produs găsit" : "produse găsite"}`}
          </p>
        )}

        {results.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {results.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        {query.length >= 2 && results.length === 0 && (
          <div className="mt-8">
            <Link href="/c/telefoane" className="text-sm text-volt hover:underline">
              Vezi toate telefoanele →
            </Link>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
