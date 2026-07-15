import { db } from "@/lib/db";
import { site } from "@/config/site";
import { ReviewForm } from "./ReviewForm";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="text-volt" aria-label={`${rating} din 5 stele`}>
      {"★".repeat(rating)}
      <span className="text-paper/20">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

/** Approved reviews + submission form + Google rating strip. */
export async function Reviews({ productId, slug }: { productId: string; slug: string }) {
  const reviews = await db.review.findMany({
    where: { productId, status: "APROBATA" },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const avg =
    reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;

  return (
    <section className="mt-14" id="recenzii">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-paper">
          Recenzii{avg != null && <span className="ml-2 text-volt">{avg.toFixed(1)} ★</span>}
          <span className="ml-2 text-sm font-normal text-paper/40">({reviews.length})</span>
        </h2>
        {/* Google Business is the primary review channel for a local shop */}
        <a
          href={`https://www.google.com/search?q=${encodeURIComponent(site.name + " " + site.address.city)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-paper/50 hover:text-volt"
        >
          Vezi și recenziile magazinului pe Google ({site.googleRating} ★) ↗
        </a>
      </div>

      <p className="mt-1 text-xs text-paper/40">
        Recenziile sunt verificate manual înainte de publicare; marcajul „cumpărător verificat&rdquo;
        înseamnă o comandă livrată care conține acest produs.
      </p>

      {reviews.length > 0 && (
        <ul className="mt-4 space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-xl border border-paper/10 bg-ink-soft p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Stars rating={r.rating} />
                <span className="text-sm font-semibold text-paper">{r.authorName}</span>
                {r.verified && (
                  <span className="rounded-sm bg-success/15 px-1.5 py-0.5 text-[10px] font-bold text-success">
                    cumpărător verificat
                  </span>
                )}
                <span className="text-xs text-paper/40">
                  {new Date(r.createdAt).toLocaleDateString("ro-RO")}
                </span>
              </div>
              <p className="mt-2 text-sm text-paper/70">{r.text}</p>
            </li>
          ))}
        </ul>
      )}

      <ReviewForm productId={productId} slug={slug} />
    </section>
  );
}
