import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";

export const dynamic = "force-dynamic";

/**
 * Customers = distinct order emails (guests included), enriched with the
 * account when one exists. Created automatically from orders — no manual
 * customer entry.
 */
export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireStaff();
  const { q } = await searchParams;

  const grouped = await db.order.groupBy({
    by: ["email"],
    where: q ? { email: { contains: q.toLowerCase() } } : undefined,
    _count: true,
    _sum: { totalBani: true },
    _max: { createdAt: true },
  });

  const users = await db.user.findMany({
    where: { email: { in: grouped.map((g) => g.email) } },
  });
  const userByEmail = new Map(users.map((u) => [u.email, u]));

  const rows = grouped
    .sort((a, b) => (b._max.createdAt?.getTime() ?? 0) - (a._max.createdAt?.getTime() ?? 0))
    .slice(0, 100);

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-paper">Clienți</h1>
      <form method="get" className="mt-3 flex gap-2">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Caută după email…"
          className="w-full max-w-md rounded-md border border-paper/15 bg-ink-soft px-3 py-2 text-sm text-paper"
        />
        <button className="rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink">Caută</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-paper/10">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-ink-soft text-left text-xs uppercase text-paper/50">
            <tr>
              <th className="px-3 py-2">Client</th>
              <th className="px-3 py-2">Cont</th>
              <th className="px-3 py-2 text-right">Comenzi</th>
              <th className="px-3 py-2 text-right">Total cheltuit</th>
              <th className="px-3 py-2">Ultima comandă</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-paper/5">
            {rows.map((g) => {
              const u = userByEmail.get(g.email);
              return (
                <tr key={g.email} className="hover:bg-ink-soft">
                  <td className="px-3 py-2">
                    <p className="font-semibold text-paper">
                      {u ? `${u.firstName} ${u.lastName}`.trim() || g.email : g.email}
                    </p>
                    <p className="text-xs text-paper/40">{u ? g.email : "cumpărător fără cont"}</p>
                  </td>
                  <td className="px-3 py-2">
                    {u?.passwordHash ? (
                      <span className="rounded-sm bg-volt/15 px-1.5 py-0.5 text-[10px] font-bold text-volt">CONT</span>
                    ) : (
                      <span className="text-xs text-paper/40">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right text-paper/80">{g._count}</td>
                  <td className="px-3 py-2 text-right font-semibold text-paper">
                    {formatBani(g._sum.totalBani ?? 0)}
                  </td>
                  <td className="px-3 py-2 text-xs text-paper/50">
                    {g._max.createdAt ? new Date(g._max.createdAt).toLocaleDateString("ro-RO") : ""}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-paper/40">
                  Niciun client încă.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
