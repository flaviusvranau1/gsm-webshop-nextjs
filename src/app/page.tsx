import Link from "next/link";
import { site } from "@/config/site";
import { getFeaturedProducts, getNavCategories } from "@/lib/services/catalog";
import { db } from "@/lib/db";
import { ProductCard } from "@/components/ProductCard";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import Hero from "@/components/Hero";
import { TrustBar } from "@/components/TrustBar";
import Reveal from "@/components/fx/Reveal";
import SpotlightCard from "@/components/fx/SpotlightCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, featured] = await Promise.all([getNavCategories(), getFeaturedProducts(8)]);

  // One representative product photo per top-level category card —
  // fetched in PARALLEL (this was a sequential N+1 per category).
  const categoryPhotos = new Map<string, string>();
  await Promise.all(
    categories.map(async (c) => {
      const p = await db.product.findFirst({
        where: {
          status: "ACTIV",
          OR: [{ categoryId: c.id }, { category: { parentId: c.id } }],
          images: { some: {} },
        },
        include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
      });
      if (p?.images[0]) categoryPhotos.set(c.id, p.images[0].url);
    }),
  );

  // Local SEO: the shop as a physical business (Google Maps / local pack).
  const localBusinessJsonLd = {
    "@context": "https://schema.org",
    "@type": "MobilePhoneStore",
    name: site.name,
    telephone: site.phoneHref,
    url: site.url,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      addressLocality: site.address.city,
      addressRegion: site.address.county,
      postalCode: site.address.zip,
      addressCountry: "RO",
    },
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "18:00" },
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "12:00" },
    ],
    priceRange: "$$",
  };

  return (
    <>
      <Navbar />
      <main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessJsonLd) }}
        />
        <Hero />
        <TrustBar />

        {/* Categories */}
        <section className="container-x py-12">
          <Reveal>
            <h2 className="font-display text-xl font-bold text-paper">Categorii</h2>
          </Reveal>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c, i) => (
              <Reveal key={c.id} delay={i * 0.06}>
                <SpotlightCard className="rounded-xl">
                  <Link
                    href={`/c/${c.slug}`}
                    className="group relative block overflow-hidden rounded-xl border border-paper/10 bg-ink-soft transition-colors hover:border-volt/50"
                  >
                    {categoryPhotos.has(c.id) ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={categoryPhotos.get(c.id)}
                          alt=""
                          className="aspect-[4/3] w-full object-cover opacity-60 transition-all duration-500 group-hover:scale-[1.04] group-hover:opacity-80"
                        />
                        <span className="font-display absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/95 to-transparent px-3 pb-3 pt-8 text-sm font-semibold text-paper">
                          {c.name}
                        </span>
                      </>
                    ) : (
                      <span className="font-display block p-4 text-center text-sm font-semibold text-paper">
                        {c.name}
                      </span>
                    )}
                  </Link>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Featured products */}
        <section className="container-x py-6">
          <Reveal>
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-xl font-bold text-paper">Recomandate</h2>
              <Link href="/c/telefoane" className="text-sm text-volt hover:underline">
                Vezi toate →
              </Link>
            </div>
          </Reveal>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((p, i) => (
              <Reveal key={p.id} delay={(i % 4) * 0.06}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </section>

        {/* Trust cards */}
        <section className="container-x py-12">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                title: "Garanție la fiecare produs",
                text: "24 luni la nou, 12 luni la refurbished — scrisă lângă preț, nu în subsol.",
              },
              {
                title: "Retur 14 zile",
                text: "Drept legal de retragere, cu formular online simplu.",
              },
              {
                title: "Plată cum vrei tu",
                text: "Ramburs la curier, card online sau ridici și plătești în magazin.",
              },
            ].map((c, i) => (
              <Reveal key={c.title} delay={i * 0.08}>
                <SpotlightCard className="h-full rounded-xl">
                  <div className="h-full rounded-xl border border-paper/10 bg-ink-soft p-6">
                    <p className="font-display text-sm font-bold text-volt">{c.title}</p>
                    <p className="mt-1 text-sm text-paper/60">{c.text}</p>
                  </div>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
