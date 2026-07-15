import Link from "next/link";
import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import { csvImportAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  await requireStaff();
  const { q, status } = await searchParams;

  const products = await db.product.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ title: { contains: q } }, { brand: { contains: q } }] } : {}),
    },
    include: {
      category: true,
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-paper">Produse</h1>
        <Link
          href="/admin/produse/nou"
          className="rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep"
        >
          + Produs nou
        </Link>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {["", "ACTIV", "DRAFT", "ARHIVAT"].map((s) => (
          <Link
            key={s || "all"}
            href={s ? `/admin/produse?status=${s}` : "/admin/produse"}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${
              (status ?? "") === s ? "border-volt text-volt" : "border-paper/15 text-paper/60"
            }`}
          >
            {s || "Toate"}
          </Link>
        ))}
        <form method="get" className="ml-auto flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Caută titlu / marcă…"
            className="rounded-md border border-paper/15 bg-ink-soft px-3 py-1.5 text-sm text-paper"
          />
          <button className="rounded-md bg-volt px-3 py-1.5 text-sm font-bold text-ink">Caută</button>
        </form>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-paper/10">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-ink-soft text-left text-xs uppercase text-paper/50">
            <tr>
              <th className="px-3 py-2">Produs</th>
              <th className="px-3 py-2">Categorie</th>
              <th className="px-3 py-2 text-right">Preț de la</th>
              <th className="px-3 py-2 text-right">Stoc total</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-paper/5">
            {products.map((p) => {
              const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
              const minPrice = Math.min(...p.variants.map((v) => v.priceBani));
              return (
                <tr key={p.id} className="hover:bg-ink-soft">
                  <td className="px-3 py-2">
                    <Link href={`/admin/produse/${p.id}`} className="flex items-center gap-3 hover:text-volt">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.images[0]?.url ?? "/images/products/placeholder.svg"}
                        alt=""
                        className="h-9 w-9 rounded object-cover"
                      />
                      <span className="font-semibold text-paper">{p.title}</span>
                      {p.isPhone && (
                        <span className="rounded-sm bg-paper/10 px-1 text-[10px] font-bold text-paper/50">
                          IMEI
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-paper/60">{p.category.name}</td>
                  <td className="px-3 py-2 text-right text-paper/80">
                    {p.variants.length > 0 ? formatBani(minPrice) : "—"}
                  </td>
                  <td className={`px-3 py-2 text-right font-bold ${totalStock === 0 ? "text-danger" : totalStock <= 2 ? "text-warning" : "text-paper/80"}`}>
                    {totalStock}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-sm px-1.5 py-0.5 text-[11px] font-bold ${
                        p.status === "ACTIV"
                          ? "bg-success/20 text-success"
                          : p.status === "DRAFT"
                            ? "bg-warning/20 text-warning"
                            : "bg-paper/10 text-paper/50"
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-paper/10 bg-ink-soft p-4">
        <div className="flex-1">
          <p className="text-sm font-semibold text-paper">Import produse din CSV</p>
          <p className="text-xs text-paper/40">
            Format: titlu, marcă, categorie ({"telefoane-apple, huse-folii, incarcatoare-cabluri…"}),
            preț (lei), stoc, descriere. Produsele intră ca DRAFT — le activezi după verificare.
          </p>
        </div>
        <form action={csvImportAction} className="flex items-center gap-2">
          <input
            type="file"
            name="csv"
            accept=".csv,text/csv"
            className="text-xs text-paper/60 file:mr-2 file:rounded-md file:border-0 file:bg-volt file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-ink"
          />
          <button className="rounded-md border border-volt/50 px-3 py-1.5 text-xs font-bold text-volt hover:bg-volt/10">
            Importă
          </button>
        </form>
      </div>
      <p className="mt-2 text-xs text-paper/40">
        Click pe produs pentru editare, prețuri, stoc și imagini.
      </p>
    </>
  );
}
