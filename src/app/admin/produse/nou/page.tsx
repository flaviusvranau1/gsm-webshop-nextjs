import Link from "next/link";
import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { productCreateAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

const input = "rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper w-full";
const label = "mb-1 block text-xs font-semibold text-paper/60";

export default async function AdminNewProductPage() {
  await requireStaff();
  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { parent: true },
  });

  return (
    <>
      <Link href="/admin/produse" className="text-xs text-paper/50 hover:text-volt">
        ← Toate produsele
      </Link>
      <h1 className="font-display mt-1 text-2xl font-bold text-paper">Produs nou</h1>
      <p className="mt-1 text-sm text-paper/50">
        Produsul intră ca <strong>Draft</strong> — îl activezi din pagina lui după ce adaugi
        pozele și verifici totul.
      </p>

      <form
        action={productCreateAction}
        className="mt-5 max-w-xl space-y-4 rounded-xl border border-paper/10 bg-ink-soft p-6"
      >
        <div>
          <label className={label}>Titlu *</label>
          <input name="title" required className={input} placeholder="ex: Husă silicon Galaxy A55" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Marcă *</label>
            <input name="brand" required className={input} placeholder="Samsung" />
          </div>
          <div>
            <label className={label}>Categorie *</label>
            <select name="categoryId" required className={input}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.parent ? `${c.parent.name} → ` : ""}{c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>Preț (lei, cu TVA) *</label>
            <input name="priceLei" type="number" step="0.01" min="0.01" required className={input} />
          </div>
          <div>
            <label className={label}>Stoc inițial</label>
            <input name="stock" type="number" min="0" defaultValue="0" className={input} />
          </div>
          <div>
            <label className={label}>Garanție (luni)</label>
            <input name="warrantyMonths" type="number" min="0" defaultValue="24" className={input} />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm text-paper/70">
              <input type="checkbox" name="isPhone" value="true" className="accent-[#ccff00]" />
              E telefon (stoc pe IMEI)
            </label>
          </div>
        </div>
        <div>
          <label className={label}>Descriere *</label>
          <textarea name="description" rows={4} required className={input} />
        </div>
        <p className="text-[11px] text-paper/40">
          La telefoane, stocul se adaugă pe bucăți (IMEI) din pagina produsului — de aceea stocul
          inițial se ignoră pentru ele.
        </p>
        <button className="rounded-md bg-volt px-5 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep">
          Creează produsul (Draft)
        </button>
      </form>
    </>
  );
}
