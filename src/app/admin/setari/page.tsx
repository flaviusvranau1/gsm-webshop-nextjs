import { requireOwner } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import { site } from "@/config/site";
import { getShippingConfig } from "@/lib/services/settings";
import { shippingSettingsAction } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

const input = "rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper w-full";
const label = "mb-1 block text-xs font-semibold text-paper/60";
const card = "rounded-xl border border-paper/10 bg-ink-soft p-5";

/** Owner-only: shop settings + audit log + demo email outbox. */
export default async function AdminSettingsPage() {
  await requireOwner();
  const [config, auditEntries, emails] = await Promise.all([
    getShippingConfig(),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
    db.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
  ]);

  return (
    <>
      <h1 className="font-display text-2xl font-bold text-paper">Setări (doar proprietar)</h1>

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">Livrare</h2>
          <form action={shippingSettingsAction} className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className={label}>Curier (lei)</label>
              <input name="courierLei" type="number" step="0.01" defaultValue={(config.courierBani / 100).toFixed(2)} className={input} />
            </div>
            <div>
              <label className={label}>Easybox (lei)</label>
              <input name="easyboxLei" type="number" step="0.01" defaultValue={(config.easyboxBani / 100).toFixed(2)} className={input} />
            </div>
            <div>
              <label className={label}>Livrare gratuită peste (lei)</label>
              <input name="freeThresholdLei" type="number" step="1" defaultValue={(config.freeShippingThresholdBani / 100).toFixed(0)} className={input} />
            </div>
            <div>
              <label className={label}>Taxă ramburs (lei)</label>
              <input name="codFeeLei" type="number" step="0.01" defaultValue={(config.codFeeBani / 100).toFixed(2)} className={input} />
            </div>
            <button className="col-span-2 rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep">
              Salvează setările de livrare
            </button>
          </form>
          <p className="mt-2 text-[11px] text-paper/40">
            Se aplică imediat la comenzile noi — totalurile se recalculează pe server.
          </p>
        </section>

        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">Date firmă (din config)</h2>
          <dl className="mt-2 space-y-1 text-sm text-paper/70">
            <p>{site.legalName} · CUI {site.cui}</p>
            <p>{site.regCom}</p>
            <p>{site.address.street}, {site.address.city}, {site.address.county}</p>
            <p>{site.phone} · {site.email}</p>
          </dl>
          <p className="mt-2 rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">
            Datele marcate TODO în src/config/site.ts se completează cu cele reale la lansare
            (apar pe factură și în subsol — obligatorii legal).
          </p>
        </section>

        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">
            Jurnal de activitate (cine / ce / când)
          </h2>
          <ul className="mt-2 space-y-1 text-xs text-paper/60">
            {auditEntries.map((a) => (
              <li key={a.id} className="border-b border-paper/5 py-1">
                <span className="text-paper/40">{new Date(a.createdAt).toLocaleString("ro-RO")}</span>{" "}
                <span className="font-semibold text-paper/80">{a.byEmail}</span>{" "}
                <span className="text-volt">{a.action}</span> {a.subject}{" "}
                <span className="text-paper/40">{a.detail}</span>
              </li>
            ))}
            {auditEntries.length === 0 && <p className="text-paper/40">Nicio acțiune încă.</p>}
          </ul>
        </section>

        <section className={card}>
          <h2 className="font-display text-base font-bold text-paper">
            Emailuri trimise (outbox demo)
          </h2>
          <ul className="mt-2 space-y-1 text-xs text-paper/60">
            {emails.map((e) => (
              <li key={e.id} className="border-b border-paper/5 py-1">
                <span className="text-paper/40">{new Date(e.createdAt).toLocaleString("ro-RO")}</span>{" "}
                <span className="font-semibold text-paper/80">{e.toEmail}</span> — {e.subject}
              </li>
            ))}
            {emails.length === 0 && <p className="text-paper/40">Niciun email încă.</p>}
          </ul>
          <p className="mt-2 text-[11px] text-paper/40">
            În demo, emailurile se „trimit&rdquo; în acest jurnal. La lansare se conectează Resend și
            pleacă real, fără nicio altă modificare.
          </p>
        </section>
      </div>
    </>
  );
}
