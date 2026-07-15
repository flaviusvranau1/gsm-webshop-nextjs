import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCategoryWithProducts, getDeviceModels } from "@/lib/services/catalog";
import { ProductCard } from "@/components/ProductCard";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CONDITION_LABELS, CONDITIONS } from "@/lib/domain/catalog-constants";
import { parsePriceRange, parseSort } from "@/lib/domain/filters";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryWithProducts(slug, {});
  if (!data) return {};
  return {
    title: data.category.name,
    description: `${data.category.name} în Bistrița — prețuri corecte, garanție la fiecare produs, livrare rapidă sau ridicare din magazin.`,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;

  // Contradictory/garbage query params are sanitized, never trusted:
  // min > max gets swapped, negatives clamp to 0, junk is ignored.
  const priceRange = parsePriceRange(sp.min, sp.max);
  const filters = {
    brand: sp.brand || undefined,
    condition: sp.stare || undefined,
    minBani: priceRange.minBani,
    maxBani: priceRange.maxBani,
    deviceModelSlug: sp.model || undefined,
  };

  const data = await getCategoryWithProducts(slug, filters);
  if (!data) notFound();
  const { category, cards: rawCards, brands } = data;

  const sort = parseSort(sp.sort);
  const cards = [...rawCards].sort((a, b) => {
    if (sort === "pret-asc") return a.priceBani - b.priceBani;
    if (sort === "pret-desc") return b.priceBani - a.priceBani;
    if (sort === "stoc") return b.availableStock - a.availableStock;
    return 0; // default: seed/newest order from the query
  });

  const isAccessoryCategory = slug === "huse-folii";
  const deviceModels = isAccessoryCategory ? await getDeviceModels() : [];

  return (
    <>
      <Navbar />
      <main className="container-x py-8">
        {/* Breadcrumbs */}
        <nav className="text-xs text-paper/40">
          <Link href="/" className="hover:text-volt">Acasă</Link>
          {category.parent && (
            <>
              {" / "}
              <Link href={`/c/${category.parent.slug}`} className="hover:text-volt">
                {category.parent.name}
              </Link>
            </>
          )}
          {" / "}
          <span className="text-paper/70">{category.name}</span>
        </nav>

        <h1 className="font-display mt-2 text-3xl font-bold text-paper">{category.name}</h1>

        {/* Subcategories */}
        {category.children.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {category.children.map((c) => (
              <Link
                key={c.id}
                href={`/c/${c.slug}`}
                className="rounded-full border border-paper/15 px-3 py-1 text-sm text-paper/70 hover:border-volt hover:text-volt"
              >
                {c.name}
              </Link>
            ))}
          </div>
        )}

        {/* Filters — plain GET form, server rendered */}
        <form method="get" className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-paper/10 bg-ink-soft p-4">
          <label className="flex flex-col gap-1 text-xs text-paper/60">
            Marcă
            <select name="brand" defaultValue={sp.brand ?? ""} className="rounded-md border border-paper/15 bg-ink px-2 py-1.5 text-sm text-paper">
              <option value="">Toate</option>
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-paper/60">
            Stare
            <select name="stare" defaultValue={sp.stare ?? ""} className="rounded-md border border-paper/15 bg-ink px-2 py-1.5 text-sm text-paper">
              <option value="">Toate</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>{CONDITION_LABELS[c]}</option>
              ))}
            </select>
          </label>
          {isAccessoryCategory && (
            <label className="flex flex-col gap-1 text-xs text-paper/60">
              Modelul telefonului tău
              <select name="model" defaultValue={sp.model ?? ""} className="rounded-md border border-paper/15 bg-ink px-2 py-1.5 text-sm text-paper">
                <option value="">Toate modelele</option>
                {deviceModels.map((m) => (
                  <option key={m.id} value={m.slug}>{m.brand} {m.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1 text-xs text-paper/60">
            Sortare
            <select name="sort" defaultValue={sp.sort ?? ""} className="rounded-md border border-paper/15 bg-ink px-2 py-1.5 text-sm text-paper">
              <option value="">Recomandate</option>
              <option value="pret-asc">Preț crescător</option>
              <option value="pret-desc">Preț descrescător</option>
              <option value="stoc">Disponibilitate</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-paper/60">
            Preț minim (lei)
            <input name="min" type="number" min="0" defaultValue={sp.min ?? ""} className="w-24 rounded-md border border-paper/15 bg-ink px-2 py-1.5 text-sm text-paper" />
          </label>
          <label className="flex flex-col gap-1 text-xs text-paper/60">
            Preț maxim (lei)
            <input name="max" type="number" min="0" defaultValue={sp.max ?? ""} className="w-24 rounded-md border border-paper/15 bg-ink px-2 py-1.5 text-sm text-paper" />
          </label>
          <button type="submit" className="rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep">
            Filtrează
          </button>
          <Link href={`/c/${slug}`} className="py-2 text-xs text-paper/50 hover:text-volt">
            Resetează
          </Link>
        </form>

        {priceRange.swapped && (
          <p className="mt-3 rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
            Prețul minim era mai mare decât cel maxim — le-am inversat pentru tine.
          </p>
        )}

        {/* Products */}
        {cards.length === 0 ? (
          <p className="mt-10 text-paper/60">
            Niciun produs nu se potrivește filtrelor. <Link href={`/c/${slug}`} className="text-volt">Resetează filtrele</Link>.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {cards.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
