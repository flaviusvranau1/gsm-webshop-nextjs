import Link from "next/link";
import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/domain/order-status";

export const dynamic = "force-dynamic";

const STATUS_COLORS: Record<string, string> = {
  NOUA: "bg-blue-500/20 text-blue-300",
  CONFIRMATA: "bg-success/20 text-success",
  IN_PREGATIRE: "bg-warning/20 text-warning",
  EXPEDIATA: "bg-purple-500/20 text-purple-300",
  LIVRATA: "bg-success/30 text-success",
  ANULATA: "bg-paper/10 text-paper/50",
  RETURNATA: "bg-danger/20 text-danger",
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireStaff();
  const { status, q } = await searchParams;

  const counts = await db.order.groupBy({ by: ["orderStatus"], _count: true });
  const countOf = (s: string) => counts.find((c) => c.orderStatus === s)?._count ?? 0;
  const total = counts.reduce((sum, c) => sum + c._count, 0);

  const orders = await db.order.findMany({
    where: {
      ...(status ? { orderStatus: status } : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q.toUpperCase() } },
              { email: { contains: q.toLowerCase() } },
              { firstName: { contains: q } },
              { lastName: { contains: q } },
              { phone: { contains: q.replace(/\s/g, "") } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-paper">Comenzi</h1>

      {/* Status tabs with counters — the owner's todo list */}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href="/admin/comenzi"
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${!status ? "border-volt text-volt" : "border-paper/15 text-paper/60"}`}
        >
          Toate ({total})
        </Link>
        {ORDER_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/comenzi?status=${s}`}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${status === s ? "border-volt text-volt" : "border-paper/15 text-paper/60"}`}
          >
            {ORDER_STATUS_LABELS[s]} ({countOf(s)})
          </Link>
        ))}
      </div>

      {/* Unified search */}
      <form method="get" className="mt-4 flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Caută: cod, nume, telefon, email…"
          className="w-full max-w-md rounded-md border border-paper/15 bg-ink-soft px-3 py-2 text-sm text-paper"
        />
        <button className="rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink">Caută</button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-xl border border-paper/10">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-ink-soft text-left text-xs uppercase text-paper/50">
            <tr>
              <th className="px-3 py-2">Comandă</th>
              <th className="px-3 py-2">Client</th>
              <th className="px-3 py-2">Plată</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-paper/5">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-ink-soft">
                <td className="px-3 py-2">
                  <Link href={`/admin/comenzi/${o.id}`} className="font-semibold text-volt hover:underline">
                    {o.code}
                  </Link>
                  <p className="text-xs text-paper/40">
                    {new Date(o.createdAt).toLocaleString("ro-RO")}
                  </p>
                </td>
                <td className="px-3 py-2 text-paper/80">
                  {o.firstName} {o.lastName}
                  <p className="text-xs text-paper/40">{o.phone}</p>
                </td>
                <td className="px-3 py-2 text-paper/70">
                  {o.paymentMethod === "RAMBURS" ? "Ramburs" : "Card"}
                  {o.paymentStatus === "PLATITA" && <span className="text-success"> ✓</span>}
                  {o.paymentStatus === "ESUATA" && <span className="text-danger"> ✗</span>}
                </td>
                <td className="px-3 py-2">
                  <span className={`rounded-sm px-1.5 py-0.5 text-[11px] font-bold ${STATUS_COLORS[o.orderStatus] ?? ""}`}>
                    {ORDER_STATUS_LABELS[o.orderStatus as OrderStatus] ?? o.orderStatus}
                  </span>
                </td>
                <td className="px-3 py-2 text-right font-semibold text-paper">
                  {formatBani(o.totalBani)}
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-paper/40">
                  Nicio comandă {status ? `cu statusul ${status}` : ""}{q ? ` pentru „${q}"` : ""}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
