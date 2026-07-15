import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import {
  categoryCreateAction,
  categoryDeleteAction,
  categoryRenameAction,
} from "@/app/actions/admin";

export const dynamic = "force-dynamic";

const input = "rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper w-full";
const label = "mb-1 block text-xs font-semibold text-paper/60";

export default async function AdminCategoriesPage() {
  await requireStaff();
  const categories = await db.category.findMany({
    where: { parentId: null },
    orderBy: { sortOrder: "asc" },
    include: {
      children: { orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } },
      _count: { select: { products: true } },
    },
  });

  const Row = ({
    c,
    indent,
  }: {
    c: { id: string; name: string; _count: { products: number } };
    indent?: boolean;
  }) => (
    <div className={`flex items-center gap-2 border-b border-paper/5 py-2 ${indent ? "pl-8" : ""}`}>
      <form action={categoryRenameAction} className="flex flex-1 items-center gap-2">
        <input type="hidden" name="categoryId" value={c.id} />
        <input name="name" defaultValue={c.name} className={`${input} max-w-xs`} />
        <button className="rounded-md border border-paper/20 px-2 py-1.5 text-[11px] font-semibold text-paper/60 hover:border-volt hover:text-volt">
          Redenumește
        </button>
      </form>
      <span className="text-xs text-paper/40">{c._count.products} produse</span>
      {c._count.products === 0 && (
        <form action={categoryDeleteAction}>
          <input type="hidden" name="categoryId" value={c.id} />
          <button className="text-[11px] text-paper/30 underline hover:text-danger">Șterge</button>
        </form>
      )}
    </div>
  );

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-paper">Categorii</h1>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="rounded-xl border border-paper/10 bg-ink-soft p-5">
          {categories.map((c) => (
            <div key={c.id}>
              <Row c={c} />
              {c.children.map((ch) => (
                <Row key={ch.id} c={ch} indent />
              ))}
            </div>
          ))}
        </section>

        <section className="h-fit rounded-xl border border-paper/10 bg-ink-soft p-5">
          <h2 className="font-display text-base font-bold text-paper">Categorie nouă</h2>
          <form action={categoryCreateAction} className="mt-3 space-y-3">
            <div>
              <label className={label}>Nume</label>
              <input name="name" required className={input} placeholder="ex: Gadgeturi" />
            </div>
            <div>
              <label className={label}>Sub categoria (opțional)</label>
              <select name="parentId" className={input}>
                <option value="">— categorie principală —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <button className="w-full rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep">
              Creează categoria
            </button>
          </form>
          <p className="mt-3 text-[11px] text-paper/40">
            Categoriile cu produse sau subcategorii nu pot fi șterse — mută întâi produsele.
          </p>
        </section>
      </div>
    </>
  );
}
