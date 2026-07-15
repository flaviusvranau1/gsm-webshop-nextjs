import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { moderateReviewAction } from "@/app/actions/reviews";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  await requireStaff();
  const pending = await db.review.findMany({
    where: { status: "IN_ASTEPTARE" },
    include: { product: { select: { title: true, slug: true } } },
    orderBy: { createdAt: "asc" },
  });
  const recent = await db.review.findMany({
    where: { status: { not: "IN_ASTEPTARE" } },
    include: { product: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-paper">
        Recenzii{pending.length > 0 && <span className="ml-2 text-volt">({pending.length} în așteptare)</span>}
      </h1>

      <div className="mt-4 space-y-3">
        {pending.map((r) => (
          <div key={r.id} className="rounded-xl border border-paper/10 bg-ink-soft p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-volt">{"★".repeat(r.rating)}</span>
              <span className="font-semibold text-paper">{r.authorName}</span>
              <span className="text-paper/40">({r.email})</span>
              {r.verified && (
                <span className="rounded-sm bg-success/15 px-1.5 py-0.5 text-[10px] font-bold text-success">
                  cumpărător verificat
                </span>
              )}
              <span className="text-xs text-paper/40">→ {r.product.title}</span>
            </div>
            <p className="mt-2 text-sm text-paper/70">{r.text}</p>
            <div className="mt-3 flex gap-2">
              <form action={moderateReviewAction}>
                <input type="hidden" name="reviewId" value={r.id} />
                <input type="hidden" name="decision" value="APROBATA" />
                <button className="rounded-md bg-volt px-4 py-1.5 text-xs font-bold text-ink hover:bg-volt-deep">
                  Aprobă
                </button>
              </form>
              <form action={moderateReviewAction}>
                <input type="hidden" name="reviewId" value={r.id} />
                <input type="hidden" name="decision" value="RESPINSA" />
                <button className="rounded-md border border-danger/50 px-4 py-1.5 text-xs font-bold text-danger hover:bg-danger/10">
                  Respinge
                </button>
              </form>
            </div>
          </div>
        ))}
        {pending.length === 0 && (
          <p className="rounded-xl border border-paper/10 bg-ink-soft p-6 text-sm text-paper/40">
            Nicio recenzie în așteptare. 👍
          </p>
        )}
      </div>

      {recent.length > 0 && (
        <div className="mt-8">
          <h2 className="font-display text-base font-bold text-paper">Moderate recent</h2>
          <ul className="mt-2 space-y-1 text-xs text-paper/60">
            {recent.map((r) => (
              <li key={r.id} className="border-b border-paper/5 py-1">
                <span className={r.status === "APROBATA" ? "text-success" : "text-danger"}>
                  {r.status}
                </span>{" "}
                — {r.authorName} la {r.product.title} ({r.rating}★)
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
