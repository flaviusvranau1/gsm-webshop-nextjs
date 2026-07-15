"use client";

import { useActionState } from "react";
import { returRequestAction, type ReturState } from "@/app/actions/retur";

const input =
  "w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper placeholder:text-paper/30";
const label = "mb-1 block text-xs font-semibold text-paper/60";

export function ReturForm() {
  const [state, action, pending] = useActionState<ReturState, FormData>(returRequestAction, {});

  if (state.ok) {
    return (
      <p className="rounded-md border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
        ✓ Cererea de retur a fost înregistrată. Ți-am trimis pe email instrucțiunile de expediere —
        banii ajung în contul indicat în maximum 14 zile de la primirea produsului.
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        aria-hidden="true"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label}>Numărul comenzii *</label>
          <input name="orderCode" placeholder="GSM-XXXXXX" className={input} />
        </div>
        <div>
          <label className={label}>Emailul folosit la comandă *</label>
          <input name="email" type="email" placeholder="emailul tău" className={input} />
        </div>
        <div>
          <label className={label}>Titularul contului bancar *</label>
          <input name="ibanHolder" placeholder="Nume Prenume" className={input} />
        </div>
        <div>
          <label className={label}>IBAN pentru rambursare *</label>
          <input name="iban" placeholder="RO49AAAA1B31007593840000" className={input} />
        </div>
      </div>
      <div>
        <label className={label}>Motivul returului *</label>
        <select name="reason" className={input}>
          <option value="NU_CORESPUNDE">Produsul nu corespunde așteptărilor</option>
          <option value="DEFECT">Produsul este defect</option>
          <option value="ALT_MOTIV">Alt motiv</option>
        </select>
      </div>
      <div>
        <label className={label}>Detalii (opțional)</label>
        <textarea name="details" rows={2} className={input} />
      </div>
      <label className="flex items-start gap-2 text-sm text-paper/70">
        <input type="checkbox" name="acceptTerms" value="true" className="mt-0.5 accent-[#ccff00]" />
        <span>Am citit condițiile de retur de mai sus și confirm că produsul este complet. *</span>
      </label>
      {state.error && <p className="text-xs text-danger">{state.error}</p>}
      <button
        disabled={pending}
        className="rounded-md bg-volt px-5 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
      >
        {pending ? "Se trimite…" : "Trimite cererea de retur"}
      </button>
    </form>
  );
}
