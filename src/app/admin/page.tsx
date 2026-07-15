import Link from "next/link";
import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import Counter from "@/components/fx/Counter";
import DonutGauge from "@/components/fx/DonutGauge";

export const dynamic = "force-dynamic";

/**
 * Dashboard = the owner's morning glance: how much did I sell, what needs
 * my action today, what's running low. (Charts/top products = COMPLET tier.)
 */
export default async function AdminDashboard() {
  await requireStaff();

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const validSale = { orderStatus: { notIn: ["ANULATA", "RETURNATA"] } };

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 3600_000);
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 3600_000);
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [todayAgg, monthAgg, needAction, inProgress, lowStockVariants, latest, last30, topItems] =
    await Promise.all([
      db.order.aggregate({
        where: { ...validSale, createdAt: { gte: todayStart } },
        _sum: { totalBani: true },
        _count: true,
      }),
      db.order.aggregate({
        where: { ...validSale, createdAt: { gte: monthStart } },
        _sum: { totalBani: true },
        _count: true,
      }),
      db.order.count({ where: { orderStatus: "NOUA" } }),
      db.order.count({ where: { orderStatus: { in: ["CONFIRMATA", "IN_PREGATIRE"] } } }),
      db.variant.findMany({
        where: { stock: { lte: 2 }, product: { status: "ACTIV" } },
        include: { product: { select: { title: true, id: true } } },
        take: 6,
      }),
      db.order.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
      db.order.findMany({
        where: { ...validSale, createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true, totalBani: true },
      }),
      db.orderItem.groupBy({
        by: ["titleSnapshot"],
        where: { order: { ...validSale, createdAt: { gte: thirtyDaysAgo } } },
        _sum: { quantity: true, unitPriceBani: true },
        _count: true,
      }),
    ]);

  // ── PRO metrics: what a business owner actually asks ────────────────
  const [prevMonthAgg, codOutstanding, stockValueAgg, outOfStock, prev30Emails, last30Orders, pendingReviews, catRevenue] =
    await Promise.all([
      // last month, same window, for the % comparison
      db.order.aggregate({
        where: { ...validSale, createdAt: { gte: prevMonthStart, lt: monthStart } },
        _sum: { totalBani: true },
        _count: true,
      }),
      // cash the couriers still owe the shop (ramburs shipped/delivered, not yet collected)
      db.order.aggregate({
        where: {
          paymentMethod: "RAMBURS",
          paymentStatus: "IN_ASTEPTARE",
          orderStatus: { in: ["EXPEDIATA", "LIVRATA"] },
        },
        _sum: { totalBani: true },
        _count: true,
      }),
      // value of goods on the shelf (at sale price)
      db.variant.findMany({
        where: { product: { status: "ACTIV" } },
        select: { priceBani: true, stock: true },
      }),
      db.variant.count({ where: { stock: 0, product: { status: "ACTIV" } } }),
      db.order.findMany({
        where: { createdAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
        select: { email: true },
        distinct: ["email"],
      }),
      db.order.findMany({
        where: { ...validSale, createdAt: { gte: thirtyDaysAgo } },
        select: { email: true, paymentMethod: true },
      }),
      db.review.count({ where: { status: "IN_ASTEPTARE" } }),
      db.orderItem.findMany({
        where: { order: { ...validSale, createdAt: { gte: thirtyDaysAgo } } },
        select: {
          quantity: true,
          unitPriceBani: true,
          variant: { select: { product: { select: { category: { select: { name: true, parent: { select: { name: true } } } } } } } },
        },
      }),
    ]);

  const monthTotal = monthAgg._sum.totalBani ?? 0;
  const prevMonthTotal = prevMonthAgg._sum.totalBani ?? 0;
  const monthDelta =
    prevMonthTotal > 0 ? Math.round(((monthTotal - prevMonthTotal) / prevMonthTotal) * 100) : null;

  const stockValueBani = stockValueAgg.reduce((s, v) => s + v.priceBani * v.stock, 0);
  const stockPieces = stockValueAgg.reduce((s, v) => s + v.stock, 0);

  // new vs returning customers in the last 30 days
  const prevEmails = new Set(prev30Emails.map((o) => o.email));
  const emails30 = [...new Set(last30Orders.map((o) => o.email))];
  const returning = emails30.filter((e) => prevEmails.has(e)).length;
  const newCustomers = emails30.length - returning;

  // payment split
  const cardCount = last30Orders.filter((o) => o.paymentMethod === "CARD").length;
  const codCount = last30Orders.length - cardCount;
  const cardPct = last30Orders.length > 0 ? Math.round((cardCount / last30Orders.length) * 100) : 0;

  // top categories by revenue (roll subcategories into their parent)
  const catMap = new Map<string, number>();
  for (const item of catRevenue) {
    const cat = item.variant?.product.category;
    const name = cat?.parent?.name ?? cat?.name ?? "Altele";
    catMap.set(name, (catMap.get(name) ?? 0) + item.quantity * item.unitPriceBani);
  }
  const topCategories = [...catMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const maxCatRevenue = Math.max(1, ...topCategories.map(([, v]) => v));

  const currentMonthParam = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  // gauge percentages
  const totalVariants = stockValueAgg.length;
  const stockHealthPct =
    totalVariants > 0 ? Math.round(((totalVariants - outOfStock) / totalVariants) * 100) : 100;
  const newCustomerPct =
    emails30.length > 0 ? Math.round((newCustomers / emails30.length) * 100) : 0;
  const growthPct =
    prevMonthTotal > 0 ? Math.min(100, Math.round((monthTotal / prevMonthTotal) * 100)) : 100;

  // Average order value + 30-day daily buckets for the bar chart.
  const aovBani = monthAgg._count > 0 ? Math.round((monthAgg._sum.totalBani ?? 0) / monthAgg._count) : 0;
  const days: Array<{ label: string; totalBani: number }> = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const next = new Date(d.getTime() + 24 * 3600_000);
    const total = last30
      .filter((o) => o.createdAt >= d && o.createdAt < next)
      .reduce((s, o) => s + o.totalBani, 0);
    days.push({ label: `${d.getDate()}.${d.getMonth() + 1}`, totalBani: total });
  }
  const maxDay = Math.max(1, ...days.map((d) => d.totalBani));

  const topProducts = topItems
    .map((t) => ({
      title: t.titleSnapshot,
      qty: t._sum.quantity ?? 0,
      revenueBani: (t._sum.quantity ?? 0) * (t._sum.unitPriceBani ?? 0) / Math.max(t._count, 1),
    }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const card = "rounded-xl border border-paper/10 bg-ink-soft p-5";

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-paper">Panou</h1>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}>
          <p className="text-xs text-paper/50">Vânzări azi</p>
          <p className="font-display mt-1 text-2xl font-bold text-paper">
            <Counter value={Math.round((todayAgg._sum.totalBani ?? 0) / 100)} suffix=" lei" />
          </p>
          <p className="text-xs text-paper/40">{todayAgg._count} comenzi</p>
        </div>
        <div className={card}>
          <p className="text-xs text-paper/50">Vânzări luna aceasta</p>
          <p className="font-display mt-1 text-2xl font-bold text-paper">
            <Counter value={Math.round(monthTotal / 100)} suffix=" lei" />
          </p>
          <p className="text-xs text-paper/40">
            {monthAgg._count} comenzi
            {monthDelta != null && (
              <span className={monthDelta >= 0 ? "ml-2 font-bold text-success" : "ml-2 font-bold text-danger"}>
                {monthDelta >= 0 ? "▲" : "▼"} {Math.abs(monthDelta)}% vs luna trecută
              </span>
            )}
          </p>
        </div>
        <Link href="/admin/comenzi?status=NOUA" className={`${card} hover:border-volt/50`}>
          <p className="text-xs text-paper/50">Comenzi NOI de procesat</p>
          <p className="font-display mt-1 text-2xl font-bold text-volt">{needAction}</p>
          <p className="text-xs text-paper/40">click pentru listă</p>
        </Link>
        <Link href="/admin/comenzi" className={`${card} hover:border-volt/50`}>
          <p className="text-xs text-paper/50">În lucru (confirmate/pregătire)</p>
          <p className="font-display mt-1 text-2xl font-bold text-paper">{inProgress}</p>
          <p className="text-xs text-paper/40">click pentru listă</p>
        </Link>
      </div>

      {/* Rotating gauges — the "wow" row */}
      <div className="mt-6 rounded-xl border border-paper/10 bg-ink-soft p-6">
        <h2 className="font-display text-base font-bold text-paper">Indicatoare</h2>
        <div className="mt-4 grid grid-cols-2 gap-6 md:grid-cols-4">
          <DonutGauge
            pct={growthPct}
            color="#ccff00"
            center={
              <>
                <span className="font-display text-2xl font-bold text-paper">
                  {monthDelta != null ? (
                    <>
                      {monthDelta >= 0 ? "+" : ""}
                      <Counter value={monthDelta} suffix="%" />
                    </>
                  ) : (
                    "—"
                  )}
                </span>
                <span className="text-[10px] uppercase text-paper/40">vs luna trecută</span>
              </>
            }
            label="Creșterea vânzărilor față de luna trecută"
          />
          <DonutGauge
            pct={100 - cardPct}
            color="#f59e0b"
            center={
              <>
                <span className="font-display text-2xl font-bold text-paper">
                  <Counter value={100 - cardPct} suffix="%" />
                </span>
                <span className="text-[10px] uppercase text-paper/40">ramburs</span>
              </>
            }
            label={`Plăți la livrare (restul de ${cardPct}% = card online)`}
          />
          <DonutGauge
            pct={newCustomerPct}
            color="#22c55e"
            center={
              <>
                <span className="font-display text-2xl font-bold text-paper">
                  <Counter value={newCustomerPct} suffix="%" />
                </span>
                <span className="text-[10px] uppercase text-paper/40">clienți noi</span>
              </>
            }
            label={`Clienți noi în ultimele 30 de zile (${returning} recurenți)`}
          />
          <DonutGauge
            pct={stockHealthPct}
            color={stockHealthPct >= 80 ? "#ccff00" : stockHealthPct >= 50 ? "#f59e0b" : "#ef4444"}
            center={
              <>
                <span className="font-display text-2xl font-bold text-paper">
                  <Counter value={stockHealthPct} suffix="%" />
                </span>
                <span className="text-[10px] uppercase text-paper/40">pe stoc</span>
              </>
            }
            label={`Sănătatea stocului (${outOfStock} variante epuizate)`}
          />
        </div>
      </div>

      {/* PRO row: money in transit, stock value, customers, payments, reviews */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}>
          <p className="text-xs text-paper/50">De încasat din ramburs (la curieri)</p>
          <p className="font-display mt-1 text-2xl font-bold text-warning">
            {formatBani(codOutstanding._sum.totalBani ?? 0)}
          </p>
          <p className="text-xs text-paper/40">{codOutstanding._count} colete pe drum / livrate</p>
        </div>
        <div className={card}>
          <p className="text-xs text-paper/50">Valoarea stocului (preț de vânzare)</p>
          <p className="font-display mt-1 text-2xl font-bold text-paper">
            {formatBani(stockValueBani)}
          </p>
          <p className="text-xs text-paper/40">
            {stockPieces} bucăți ·{" "}
            <span className={outOfStock > 0 ? "font-bold text-danger" : ""}>
              {outOfStock} variante epuizate
            </span>
          </p>
        </div>
        <div className={card}>
          <p className="text-xs text-paper/50">Clienți în ultimele 30 de zile</p>
          <p className="font-display mt-1 text-2xl font-bold text-paper">
            {newCustomers} <span className="text-sm font-normal text-paper/50">noi</span>
            {" · "}
            {returning} <span className="text-sm font-normal text-paper/50">recurenți</span>
          </p>
          <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-paper/10">
            <span
              className="bg-volt"
              style={{ width: `${emails30.length > 0 ? (newCustomers / emails30.length) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className={card}>
          <p className="text-xs text-paper/50">Plăți (30 zile): ramburs vs card</p>
          <p className="font-display mt-1 text-2xl font-bold text-paper">
            {100 - cardPct}% <span className="text-sm font-normal text-paper/50">ramburs</span>
          </p>
          <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-paper/10">
            <span className="bg-warning" style={{ width: `${100 - cardPct}%` }} />
            <span className="bg-volt" style={{ width: `${cardPct}%` }} />
          </div>
          <p className="mt-1 text-xs text-paper/40">
            {codCount} ramburs · {cardCount} card ({cardPct}%)
          </p>
        </div>
      </div>

      {/* utility row: reviews queue + accountant export */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {pendingReviews > 0 && (
          <Link
            href="/admin/recenzii"
            className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-bold text-warning hover:bg-warning/20"
          >
            {pendingReviews} recenzii așteaptă moderarea →
          </Link>
        )}
        <a
          href={`/admin/export/comenzi?luna=${currentMonthParam}`}
          className="rounded-md border border-paper/20 px-3 py-2 text-xs font-semibold text-paper/70 hover:border-volt hover:text-volt"
        >
          ⬇ Exportă comenzile lunii (CSV pentru contabilitate)
        </a>
      </div>

      {/* 30-day sales chart (pure SVG, server-rendered) + AOV + top products */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className={card}>
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-base font-bold text-paper">
              Vânzări — ultimele 30 de zile
            </h2>
            <p className="text-xs text-paper/50">
              Coș mediu: <span className="font-bold text-volt">{formatBani(aovBani)}</span>
            </p>
          </div>
          <svg viewBox="0 0 600 160" className="mt-3 w-full" role="img" aria-label="Grafic vânzări 30 zile">
            {days.map((d, i) => {
              const h = Math.round((d.totalBani / maxDay) * 130);
              return (
                <g key={i}>
                  <rect
                    x={i * 20 + 2}
                    y={140 - h}
                    width={14}
                    height={Math.max(h, 1)}
                    rx={2}
                    fill={d.totalBani > 0 ? "#ccff00" : "#2a2a2e"}
                    opacity={d.totalBani > 0 ? 0.9 : 0.6}
                  >
                    <title>{`${d.label}: ${formatBani(d.totalBani)}`}</title>
                  </rect>
                  {i % 5 === 0 && (
                    <text x={i * 20 + 9} y={155} textAnchor="middle" fontSize="9" fill="#55555c">
                      {d.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </section>

        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">Top categorii (30 zile)</h2>
          <ul className="mt-2 space-y-2">
            {topCategories.map(([name, revenue]) => (
              <li key={name}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-paper/80">{name}</span>
                  <span className="font-semibold text-paper">{formatBani(revenue)}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper/10">
                  <span
                    className="block h-full bg-volt"
                    style={{ width: `${(revenue / maxCatRevenue) * 100}%` }}
                  />
                </div>
              </li>
            ))}
            {topCategories.length === 0 && (
              <p className="text-sm text-paper/40">Încă nu sunt vânzări în ultimele 30 de zile.</p>
            )}
          </ul>
          <h2 className="font-display mt-5 text-base font-bold text-paper">Top produse (30 zile)</h2>
          <ul className="mt-2 space-y-2">
            {topProducts.map((t, i) => (
              <li key={t.title} className="flex items-center justify-between text-sm">
                <span className="text-paper/80">
                  <span className="mr-2 font-display font-bold text-volt">{i + 1}.</span>
                  {t.title}
                </span>
                <span className="font-semibold text-paper">{t.qty} buc</span>
              </li>
            ))}
            {topProducts.length === 0 && (
              <p className="text-sm text-paper/40">Încă nu sunt vânzări în ultimele 30 de zile.</p>
            )}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">Ultimele comenzi</h2>
          <ul className="mt-2 divide-y divide-paper/5">
            {latest.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/admin/comenzi/${o.id}`}
                  className="flex items-center justify-between py-2 text-sm hover:text-volt"
                >
                  <span className="text-paper/80">
                    {o.code} · {o.firstName} {o.lastName}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="rounded-sm bg-paper/10 px-1.5 py-0.5 text-[10px] font-bold text-paper/60">
                      {o.orderStatus}
                    </span>
                    <span className="font-semibold text-paper">{formatBani(o.totalBani)}</span>
                  </span>
                </Link>
              </li>
            ))}
            {latest.length === 0 && <p className="py-2 text-sm text-paper/40">Nicio comandă încă.</p>}
          </ul>
        </section>

        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">Stoc redus (≤ 2 buc)</h2>
          <ul className="mt-2 divide-y divide-paper/5">
            {lowStockVariants.map((v) => (
              <li key={v.id}>
                <Link
                  href={`/admin/produse/${v.product.id}`}
                  className="flex items-center justify-between py-2 text-sm hover:text-volt"
                >
                  <span className="text-paper/80">
                    {v.product.title} <span className="text-paper/40">({v.sku})</span>
                  </span>
                  <span className={`font-bold ${v.stock === 0 ? "text-danger" : "text-warning"}`}>
                    {v.stock} buc
                  </span>
                </Link>
              </li>
            ))}
            {lowStockVariants.length === 0 && (
              <p className="py-2 text-sm text-paper/40">Totul e pe stoc. 👍</p>
            )}
          </ul>
        </section>
      </div>
    </>
  );
}
