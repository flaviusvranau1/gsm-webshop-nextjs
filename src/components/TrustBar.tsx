import Counter from "@/components/fx/Counter";
import Reveal from "@/components/fx/Reveal";
import { db } from "@/lib/db";

/**
 * Animated stat counters under the hero (urban-gsm pattern). Product and
 * brand counts are REAL (from the DB); the rest are demo placeholders the
 * owner replaces with his real numbers at launch.
 */
export async function TrustBar() {
  const [productCount, brands] = await Promise.all([
    db.product.count({ where: { status: "ACTIV" } }),
    db.product.findMany({ where: { status: "ACTIV" }, select: { brand: true }, distinct: ["brand"] }),
  ]);

  const stats: Array<{ value: number; suffix: string; label: string }> = [
    { value: productCount, suffix: "", label: "produse în stoc" },
    { value: brands.length, suffix: "", label: "mărci de încredere" },
    { value: 24, suffix: "", label: "luni garanție la nou" },
    { value: 14, suffix: "", label: "zile drept de retur" },
  ];

  return (
    <section className="border-b border-paper/10 bg-ink-soft">
      <div className="container-x grid grid-cols-2 gap-6 py-10 md:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08}>
            <div className="text-center">
              <p className="font-display text-3xl font-bold text-volt md:text-4xl">
                <Counter value={s.value} suffix={s.suffix} />
              </p>
              <p className="mt-1 text-xs uppercase tracking-wide text-paper/50">{s.label}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
