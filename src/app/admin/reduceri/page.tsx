import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import { couponCreateAction, couponToggleAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

const input = "rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper w-full";
const label = "mb-1 block text-xs font-semibold text-paper/60";

export default async function AdminCouponsPage() {
  await requireStaff();
  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-paper">Coduri de reducere</h1>

      <div className="mt-4 grid gap-6 lg:grid-cols-[380px_1fr]">
        <section className="h-fit rounded-xl border border-paper/10 bg-ink-soft p-5">
          <h2 className="font-display text-base font-bold text-paper">Cod nou</h2>
          <form action={couponCreateAction} className="mt-3 space-y-3">
            <div>
              <label className={label}>Cod (fără spații)</label>
              <input name="code" placeholder="BUNVENIT10" className={input} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={label}>Tip</label>
                <select name="type" className={input}>
                  <option value="PROCENT">Procent (%)</option>
                  <option value="SUMA_FIXA">Sumă fixă (lei)</option>
                </select>
              </div>
              <div>
                <label className={label}>Valoare</label>
                <input name="value" type="number" min="1" placeholder="10" className={input} />
              </div>
              <div>
                <label className={label}>Comandă minimă (lei)</label>
                <input name="minLei" type="number" min="0" defaultValue="0" className={input} />
              </div>
              <div>
                <label className={label}>Utilizări maxime</label>
                <input name="maxUses" type="number" min="1" placeholder="nelimitat" className={input} />
              </div>
            </div>
            <div>
              <label className={label}>Expiră la (opțional)</label>
              <input name="expiresAt" type="date" className={input} />
            </div>
            <button className="w-full rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep">
              Creează codul
            </button>
          </form>
        </section>

        <section className="overflow-x-auto rounded-xl border border-paper/10">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-ink-soft text-left text-xs uppercase text-paper/50">
              <tr>
                <th className="px-3 py-2">Cod</th>
                <th className="px-3 py-2">Reducere</th>
                <th className="px-3 py-2">Condiții</th>
                <th className="px-3 py-2 text-right">Folosit</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper/5">
              {coupons.map((c) => (
                <tr key={c.id} className="hover:bg-ink-soft">
                  <td className="px-3 py-2 font-mono font-bold text-volt">{c.code}</td>
                  <td className="px-3 py-2 text-paper/80">
                    {c.type === "PROCENT" ? `${c.value}%` : formatBani(c.value)}
                  </td>
                  <td className="px-3 py-2 text-xs text-paper/50">
                    {c.minSubtotalBani > 0 && <>min. {formatBani(c.minSubtotalBani)} · </>}
                    {c.expiresAt
                      ? `expiră ${new Date(c.expiresAt).toLocaleDateString("ro-RO")}`
                      : "fără expirare"}
                  </td>
                  <td className="px-3 py-2 text-right text-paper/80">
                    {c.usedCount}
                    {c.maxUses != null && ` / ${c.maxUses}`}
                  </td>
                  <td className="px-3 py-2">
                    <form action={couponToggleAction}>
                      <input type="hidden" name="couponId" value={c.id} />
                      <button
                        className={`rounded-sm px-2 py-0.5 text-[11px] font-bold ${
                          c.active
                            ? "bg-success/20 text-success"
                            : "bg-paper/10 text-paper/50"
                        }`}
                        title="Click pentru activare/dezactivare"
                      >
                        {c.active ? "ACTIV" : "OPRIT"}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {coupons.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-paper/40">
                    Niciun cod încă — creează primul în stânga.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
