import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { formatBani } from "@/lib/domain/money";
import {
  compatibilityToggleAction,
  deviceModelCreateAction,
  imageDeleteAction,
  imageUploadAction,
  productDeleteAction,
  productDuplicateAction,
  productModelLinkAction,
  productUpdateAction,
  stockAdjustAction,
  stockUnitAddAction,
  variantCreateAction,
  variantDeleteAction,
  variantPriceAction,
} from "@/app/actions/admin";

export const dynamic = "force-dynamic";

const input =
  "rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper w-full";
const label = "mb-1 block text-xs font-semibold text-paper/60";
const card = "rounded-xl border border-paper/10 bg-ink-soft p-5";

export default async function AdminProductEdit({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff();
  const { id } = await params;
  const product = await db.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        include: {
          stockUnits: { orderBy: { createdAt: "desc" } },
        },
      },
    },
  });
  if (!product) notFound();

  const adjustments = await db.stockAdjustment.findMany({
    where: { variantId: { in: product.variants.map((v) => v.id) } },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const [deviceModels, compatibilities, soldCount] = await Promise.all([
    db.deviceModel.findMany({ orderBy: [{ brand: "asc" }, { name: "asc" }] }),
    db.accessoryCompatibility.findMany({ where: { productId: product.id } }),
    db.orderItem.count({ where: { variant: { productId: product.id } } }),
  ]);
  const compatibleIds = new Set(compatibilities.map((c) => c.deviceModelId));

  return (
    <>
      <Link href="/admin/produse" className="text-xs text-paper/50 hover:text-volt">
        ← Toate produsele
      </Link>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-paper">{product.title}</h1>
        <form action={productDuplicateAction}>
          <input type="hidden" name="productId" value={product.id} />
          <button
            className="rounded-md border border-paper/20 px-4 py-2 text-sm font-semibold text-paper/70 hover:border-volt hover:text-volt"
            title="Copiază produsul cu tot cu variante și poze — ca Draft"
          >
            ⧉ Duplică
          </button>
        </form>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Base data */}
          <section className={card}>
            <h2 className="font-display text-base font-bold text-paper">Date produs</h2>
            <form action={productUpdateAction} className="mt-3 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="productId" value={product.id} />
              <div className="sm:col-span-2">
                <label className={label}>Titlu</label>
                <input name="title" defaultValue={product.title} className={input} />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Descriere</label>
                <textarea name="description" rows={3} defaultValue={product.description} className={input} />
              </div>
              <div>
                <label className={label}>Marcă</label>
                <input name="brand" defaultValue={product.brand} className={input} />
              </div>
              <div>
                <label className={label}>Garanție (luni)</label>
                <input name="warrantyMonths" type="number" defaultValue={product.warrantyMonths} className={input} />
              </div>
              <div>
                <label className={label}>Status</label>
                <select name="status" defaultValue={product.status} className={input}>
                  <option value="DRAFT">Draft (nevizibil)</option>
                  <option value="ACTIV">Activ (în magazin)</option>
                  <option value="ARHIVAT">Arhivat (nu se mai vinde)</option>
                </select>
              </div>
              <div className="flex items-end">
                <button className="rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep">
                  Salvează
                </button>
              </div>
            </form>
          </section>

          {/* Variants: price + stock */}
          <section className={card}>
            <h2 className="font-display text-base font-bold text-paper">
              Variante — preț și stoc
            </h2>
            <div className="mt-3 space-y-4">
              {product.variants.map((v) => (
                <div key={v.id} className="rounded-lg border border-paper/10 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-paper">
                      {[v.storageGb ? `${v.storageGb} GB` : null, v.color, v.condition !== "NOU" ? v.condition : null, v.grade]
                        .filter(Boolean)
                        .join(" · ") || "Standard"}
                      <span className="ml-2 text-xs text-paper/40">{v.sku}</span>
                    </p>
                    <p className="text-sm text-paper/70">
                      Stoc: <span className={`font-bold ${v.stock === 0 ? "text-danger" : "text-paper"}`}>{v.stock}</span>
                      {" · "}
                      {formatBani(v.priceBani)}
                    </p>
                  </div>

                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {/* price */}
                    <form action={variantPriceAction} className="flex items-end gap-2">
                      <input type="hidden" name="variantId" value={v.id} />
                      <div>
                        <label className={label}>Preț (lei)</label>
                        <input
                          name="priceLei"
                          type="number"
                          step="0.01"
                          defaultValue={(v.priceBani / 100).toFixed(2)}
                          className={input}
                        />
                      </div>
                      <div>
                        <label className={label}>Preț barat (lei)</label>
                        <input
                          name="compareAtLei"
                          type="number"
                          step="0.01"
                          defaultValue={v.compareAtBani ? (v.compareAtBani / 100).toFixed(2) : ""}
                          className={input}
                        />
                      </div>
                      <button className="rounded-md border border-volt/50 px-3 py-2 text-xs font-bold text-volt hover:bg-volt/10">
                        Salvează
                      </button>
                    </form>

                    {/* stock adjust (accessories) or IMEI intake (phones) */}
                    {product.isPhone ? (
                      <form action={stockUnitAddAction} className="flex items-end gap-2">
                        <input type="hidden" name="variantId" value={v.id} />
                        <div className="flex-1">
                          <label className={label}>Adaugă bucată (IMEI)</label>
                          <input name="imei" placeholder="15 cifre" className={input} />
                        </div>
                        <div className="w-20">
                          <label className={label}>Bat. %</label>
                          <input name="batteryPct" type="number" min="1" max="100" className={input} />
                        </div>
                        <button className="rounded-md border border-success/50 px-3 py-2 text-xs font-bold text-success hover:bg-success/10">
                          + Recepție
                        </button>
                      </form>
                    ) : (
                      <form action={stockAdjustAction} className="flex items-end gap-2">
                        <input type="hidden" name="variantId" value={v.id} />
                        <div className="w-24">
                          <label className={label}>Ajustare ±</label>
                          <input name="delta" type="number" placeholder="+5" className={input} />
                        </div>
                        <div className="flex-1">
                          <label className={label}>Motiv (obligatoriu)</label>
                          <input name="reason" placeholder="recepție marfă / inventar / defect" className={input} />
                        </div>
                        <button className="rounded-md border border-success/50 px-3 py-2 text-xs font-bold text-success hover:bg-success/10">
                          Aplică
                        </button>
                      </form>
                    )}
                  </div>

                  {/* delete: only variants with zero sold history can go */}
                  <form action={variantDeleteAction} className="mt-2 text-right">
                    <input type="hidden" name="variantId" value={v.id} />
                    <button
                      className="text-[11px] text-paper/30 underline hover:text-danger"
                      title="Se poate șterge doar dacă nu are comenzi în istoric"
                    >
                      Șterge varianta
                    </button>
                  </form>

                  {/* IMEI list for phones */}
                  {product.isPhone && v.stockUnits.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {v.stockUnits.map((u) => (
                        <span
                          key={u.id}
                          className={`rounded-sm px-1.5 py-0.5 text-[10px] font-mono ${
                            u.status === "IN_STOC"
                              ? "bg-success/15 text-success"
                              : u.status === "REZERVAT" || u.status === "VANDUT"
                                ? "bg-paper/10 text-paper/50"
                                : "bg-warning/15 text-warning"
                          }`}
                          title={u.status}
                        >
                          {u.imei} {u.batteryPct ? `· ${u.batteryPct}%` : ""} · {u.status}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add variant */}
            <details className="mt-4 rounded-lg border border-volt/20 bg-volt/5 p-3">
              <summary className="cursor-pointer text-sm font-bold text-volt">
                + Adaugă variantă (stocare / culoare / stare nouă)
              </summary>
              <form action={variantCreateAction} className="mt-3 grid gap-2 sm:grid-cols-4">
                <input type="hidden" name="productId" value={product.id} />
                <div>
                  <label className={label}>Stocare (GB)</label>
                  <input name="storageGb" type="number" placeholder="128" className={input} />
                </div>
                <div>
                  <label className={label}>Culoare</label>
                  <input name="color" placeholder="Negru" className={input} />
                </div>
                <div>
                  <label className={label}>Stare</label>
                  <select name="condition" className={input}>
                    <option value="NOU">Nou</option>
                    <option value="SWAP">Swap</option>
                    <option value="SH">Second-hand</option>
                    <option value="REFURBISHED">Refurbished</option>
                  </select>
                </div>
                <div>
                  <label className={label}>Grad (la SH/refurb.)</label>
                  <select name="grade" className={input}>
                    <option value="">—</option>
                    <option value="A_PLUS">A+</option>
                    <option value="A">A</option>
                    <option value="B">B</option>
                    <option value="C">C</option>
                  </select>
                </div>
                <div>
                  <label className={label}>Baterie %</label>
                  <input name="batteryPct" type="number" min="1" max="100" className={input} />
                </div>
                <div>
                  <label className={label}>Preț (lei) *</label>
                  <input name="priceLei" type="number" step="0.01" min="0.01" required className={input} />
                </div>
                <div>
                  <label className={label}>Stoc inițial</label>
                  <input name="stock" type="number" min="0" defaultValue="0" className={input} />
                </div>
                <div className="flex items-end">
                  <button className="w-full rounded-md bg-volt px-3 py-2 text-xs font-bold text-ink hover:bg-volt-deep">
                    Adaugă varianta
                  </button>
                </div>
              </form>
              {product.isPhone && (
                <p className="mt-2 text-[11px] text-paper/40">
                  La telefoane stocul inițial se ignoră — bucățile se adaugă pe IMEI după creare.
                </p>
              )}
            </details>
          </section>

          {/* Device model link (phones) / compatibility matrix (accessories) */}
          <section className={card}>
            <h2 className="font-display text-base font-bold text-paper">
              {product.isPhone ? "Modelul dispozitivului" : "Compatibilitate (modelele pe care se potrivește)"}
            </h2>
            {product.isPhone ? (
              <form action={productModelLinkAction} className="mt-3 flex items-end gap-2">
                <input type="hidden" name="productId" value={product.id} />
                <div className="flex-1">
                  <label className={label}>
                    Modelul din nomenclator (leagă telefonul de accesoriile compatibile)
                  </label>
                  <select name="deviceModelId" defaultValue={product.deviceModelId ?? ""} className={input}>
                    <option value="">— fără model —</option>
                    {deviceModels.map((m) => (
                      <option key={m.id} value={m.id}>{m.brand} {m.name}</option>
                    ))}
                  </select>
                </div>
                <button className="rounded-md border border-volt/50 px-3 py-2 text-xs font-bold text-volt hover:bg-volt/10">
                  Salvează
                </button>
              </form>
            ) : (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {deviceModels.map((m) => (
                  <form key={m.id} action={compatibilityToggleAction}>
                    <input type="hidden" name="productId" value={product.id} />
                    <input type="hidden" name="deviceModelId" value={m.id} />
                    <button
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        compatibleIds.has(m.id)
                          ? "border-volt bg-volt/15 text-volt"
                          : "border-paper/15 text-paper/50 hover:border-paper/40"
                      }`}
                      title={compatibleIds.has(m.id) ? "Click pentru a scoate" : "Click pentru a adăuga"}
                    >
                      {compatibleIds.has(m.id) ? "✓ " : ""}{m.brand} {m.name}
                    </button>
                  </form>
                ))}
              </div>
            )}
            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-paper/50 hover:text-volt">
                Modelul nu e în listă? Adaugă-l
              </summary>
              <form action={deviceModelCreateAction} className="mt-2 flex gap-2">
                <input type="hidden" name="productId" value={product.id} />
                <input name="brand" placeholder="Marcă (ex: Apple)" className={input} />
                <input name="name" placeholder="Model (ex: iPhone 17)" className={input} />
                <button className="shrink-0 rounded-md border border-volt/50 px-3 py-2 text-xs font-bold text-volt hover:bg-volt/10">
                  + Model
                </button>
              </form>
            </details>
          </section>

          {/* Danger zone */}
          <section className={`${card} border-danger/20`}>
            <h2 className="font-display text-base font-bold text-danger">Zonă periculoasă</h2>
            {soldCount > 0 ? (
              <p className="mt-2 text-xs text-paper/50">
                Produsul are {soldCount} vânzări în istoric — nu se poate șterge (facturile au
                nevoie de el). Folosește statusul <strong>Arhivat</strong> ca să-l scoți din magazin.
              </p>
            ) : (
              <form action={productDeleteAction} className="mt-2">
                <input type="hidden" name="productId" value={product.id} />
                <button className="rounded-md border border-danger/50 px-4 py-2 text-xs font-bold text-danger hover:bg-danger/10">
                  Șterge definitiv produsul
                </button>
                <span className="ml-2 text-[11px] text-paper/40">
                  — permis doar pentru produse fără nicio vânzare
                </span>
              </form>
            )}
          </section>
        </div>

        {/* Images + stock journal */}
        <aside className="space-y-4">
          <section className={card}>
            <h2 className="font-display text-base font-bold text-paper">Imagini</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {product.images.map((img) => (
                <div key={img.id} className="group relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="aspect-square w-full rounded-md object-cover" />
                  <form action={imageDeleteAction} className="absolute right-1 top-1">
                    <input type="hidden" name="imageId" value={img.id} />
                    <button
                      className="rounded bg-danger/90 px-1.5 text-xs font-bold text-white opacity-0 group-hover:opacity-100"
                      title="Șterge imaginea"
                    >
                      ✕
                    </button>
                  </form>
                </div>
              ))}
            </div>
            <form action={imageUploadAction} className="mt-3">
              <input type="hidden" name="productId" value={product.id} />
              <input
                type="file"
                name="image"
                accept="image/jpeg,image/png,image/webp"
                className="block w-full text-xs text-paper/60 file:mr-2 file:rounded-md file:border-0 file:bg-volt file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-ink"
              />
              <button className="mt-2 rounded-md border border-paper/20 px-3 py-1.5 text-xs font-semibold text-paper/70 hover:border-volt hover:text-volt">
                Încarcă imaginea
              </button>
              <p className="mt-1 text-[10px] text-paper/40">JPG/PNG/WebP, max 8 MB.</p>
            </form>
          </section>

          <section className={card}>
            <h2 className="font-display text-base font-bold text-paper">Jurnal stoc (ultimele 10)</h2>
            <ul className="mt-2 space-y-1 text-xs text-paper/60">
              {adjustments.map((a) => (
                <li key={a.id} className="flex justify-between gap-2 border-b border-paper/5 py-1">
                  <span>{a.reason}</span>
                  <span className={`font-bold ${a.delta > 0 ? "text-success" : "text-danger"}`}>
                    {a.delta > 0 ? "+" : ""}
                    {a.delta}
                  </span>
                </li>
              ))}
              {adjustments.length === 0 && <p className="text-paper/40">Nicio ajustare manuală încă.</p>}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
