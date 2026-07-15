import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { site } from "@/config/site";
import { getProductDetail } from "@/lib/services/catalog";
import { ProductCard } from "@/components/ProductCard";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PriceTag } from "@/components/ui/PriceTag";
import { ConditionBadge, DiscountBadge, StockBadge } from "@/components/ui/Badges";
import { CONDITION_LABELS, GRADE_LABELS } from "@/lib/domain/catalog-constants";
import { formatBani, monthlyInstallmentBani } from "@/lib/domain/money";
import { estimateDeliveryDate, formatDeliveryDate } from "@/lib/domain/delivery";
import { addToCartAndGoAction } from "@/app/actions/cart";
import { toggleWishlistAction } from "@/app/actions/auth";
import { Reviews } from "@/components/Reviews";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string; img?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProductDetail(slug);
  if (!data) return {};
  const cheapest = data.variants[0];
  return {
    title: data.product.title,
    description: `${data.product.title} — de la ${formatBani(cheapest?.priceBani ?? 0)}, garanție ${data.product.warrantyMonths} luni, în stoc la ${site.name}.`,
  };
}

function variantLabel(v: {
  storageGb: number | null;
  color: string | null;
  condition: string;
  grade: string | null;
}): string {
  const parts: string[] = [];
  if (v.storageGb) parts.push(`${v.storageGb} GB`);
  if (v.color) parts.push(v.color);
  if (v.condition !== "NOU") {
    parts.push(CONDITION_LABELS[v.condition as keyof typeof CONDITION_LABELS] ?? v.condition);
    if (v.grade) parts.push(GRADE_LABELS[v.grade as keyof typeof GRADE_LABELS] ?? v.grade);
  }
  return parts.join(" · ") || "Standard";
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { v, img } = await searchParams;
  // Product detail and session are independent — fetch them together.
  const [data, session] = await Promise.all([getProductDetail(slug), getSession()]);
  if (!data) notFound();
  const { product, variants, compatibleAccessories } = data;

  const imgIdx = Math.min(Math.max(Number.parseInt(img ?? "0", 10) || 0, 0), product.images.length - 1);
  const activeImage = product.images[imgIdx] ?? product.images[0];

  const selected = variants.find((x) => x.sku === v) ?? variants[0];
  if (!selected) notFound();

  const inWishlist = session
    ? Boolean(
        await db.wishlistItem.findUnique({
          where: { userId_productId: { userId: session.uid, productId: product.id } },
        }),
      )
    : false;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    brand: { "@type": "Brand", name: product.brand },
    description: product.description,
    image: product.images.map((i) => `${site.url}${i.url}`),
    offers: {
      "@type": "Offer",
      priceCurrency: "RON",
      price: (selected.priceBani / 100).toFixed(2),
      availability:
        selected.available > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition:
        selected.condition === "NOU"
          ? "https://schema.org/NewCondition"
          : "https://schema.org/RefurbishedCondition",
      seller: { "@type": "Organization", name: site.name },
    },
  };

  return (
    <>
      <Navbar />
      <main className="container-x py-8">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Breadcrumbs */}
        <nav className="text-xs text-paper/40">
          <Link href="/" className="hover:text-volt">Acasă</Link>
          {" / "}
          {product.category.parent && (
            <>
              <Link href={`/c/${product.category.parent.slug}`} className="hover:text-volt">
                {product.category.parent.name}
              </Link>
              {" / "}
            </>
          )}
          <Link href={`/c/${product.category.slug}`} className="hover:text-volt">
            {product.category.name}
          </Link>
          {" / "}
          <span className="text-paper/70">{product.title}</span>
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          {/* Gallery: main image + thumbnails (server-side via ?img=N) */}
          <div>
            <div className="overflow-hidden rounded-xl border border-paper/10 bg-ink-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeImage?.url ?? "/images/products/placeholder.svg"}
                alt={activeImage?.alt ?? product.title}
                className="aspect-square w-full object-cover"
              />
            </div>
            {product.images.length > 1 && (
              <div className="mt-2 flex gap-2 overflow-x-auto">
                {product.images.map((im, i) => (
                  <Link
                    key={im.id}
                    href={`/p/${product.slug}?${v ? `v=${encodeURIComponent(v)}&` : ""}img=${i}`}
                    className={`shrink-0 overflow-hidden rounded-lg border-2 ${
                      i === imgIdx ? "border-volt" : "border-paper/10 hover:border-paper/40"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={im.url} alt="" className="h-16 w-16 object-cover" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div>
            <p className="text-xs uppercase tracking-wide text-paper/40">{product.brand}</p>
            <h1 className="font-display mt-1 text-3xl font-bold text-paper">{product.title}</h1>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <ConditionBadge condition={selected.condition} grade={selected.grade} />
              <DiscountBadge priceBani={selected.priceBani} compareAtBani={selected.compareAtBani} />
              <StockBadge available={selected.available} />
              <span className="rounded-sm border border-paper/15 px-1.5 py-0.5 text-[11px] font-semibold text-paper/70">
                Garanție {product.warrantyMonths} luni
              </span>
            </div>

            <div className="mt-4">
              <PriceTag
                priceBani={selected.priceBani}
                compareAtBani={selected.compareAtBani}
                omnibusBani={selected.omnibusBani}
                size="lg"
              />
              {selected.priceBani >= 100000 && (
                <p className="mt-1 text-sm text-paper/50">
                  sau de la{" "}
                  <span className="font-semibold text-volt">
                    {formatBani(monthlyInstallmentBani(selected.priceBani, 12))}/lună
                  </span>{" "}
                  în 12 rate prin card{" "}
                  <span className="text-paper/30">(se activează la plata online)</span>
                </p>
              )}
            </div>

            {/* Variant picker (server-side via ?v=SKU) */}
            {variants.length > 1 && (
              <div className="mt-6">
                <p className="text-sm font-semibold text-paper">Alege varianta</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {variants.map((x) => (
                    <Link
                      key={x.id}
                      href={`/p/${product.slug}?v=${encodeURIComponent(x.sku)}`}
                      className={`rounded-md border px-3 py-2 text-sm transition-colors ${
                        x.sku === selected.sku
                          ? "border-volt bg-volt/10 text-volt"
                          : "border-paper/15 text-paper/70 hover:border-paper/40"
                      } ${x.available === 0 ? "opacity-50" : ""}`}
                    >
                      {variantLabel(x)}
                      {x.available === 0 && " — epuizat"}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Concrete delivery date (flax lesson: a date beats "1-2 zile") */}
            {selected.available > 0 && (
              <p className="mt-3 text-sm text-paper/60">
                🚚 Livrare estimată prin curier:{" "}
                <span className="font-semibold text-paper">
                  {formatDeliveryDate(estimateDeliveryDate())}
                </span>
                <span className="ml-1 text-xs text-paper/40">
                  (la comenzile plasate până la 15:00)
                </span>
              </p>
            )}

            {/* Battery health for second-hand */}
            {selected.batteryPct != null && (
              <p className="mt-4 rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                Sănătatea bateriei: {selected.batteryPct}% — verificată la recepție, garantat minimum 85%.
              </p>
            )}

            <div className="mt-6 flex gap-3">
              <form action={addToCartAndGoAction}>
                <input type="hidden" name="variantId" value={selected.id} />
                <button
                  disabled={selected.available === 0}
                  className="rounded-md bg-volt px-6 py-3 text-sm font-bold text-ink transition-colors hover:bg-volt-deep disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {selected.available > 0 ? "Adaugă în coș" : "Stoc epuizat"}
                </button>
              </form>
              <a
                href={site.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-paper/20 px-4 py-3 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
              >
                Întreabă de acest produs
              </a>
              <form action={toggleWishlistAction}>
                <input type="hidden" name="productId" value={product.id} />
                <button
                  className="rounded-md border border-paper/20 px-4 py-3 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
                  title={inWishlist ? "Scoate de la favorite" : "Salvează la favorite"}
                >
                  {inWishlist ? "♥" : "♡"}
                </button>
              </form>
            </div>

            <div className="mt-8 border-t border-paper/10 pt-6">
              <h2 className="font-display text-lg font-bold text-paper">Descriere</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-paper/70">
                {product.description}
              </p>
            </div>
          </div>
        </div>

        {/* Compatible accessories cross-sell */}
        {compatibleAccessories.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-xl font-bold text-paper">
              Protejează-ți telefonul — accesorii compatibile
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
              {compatibleAccessories.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        <Reviews productId={product.id} slug={product.slug} />
      </main>
      <Footer />
    </>
  );
}
