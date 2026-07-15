"use client";

import { useActionState } from "react";
import { contactAction, type ContactState } from "@/app/actions/contact";

const input =
  "w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper placeholder:text-paper/30";

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(contactAction, {});

  if (state.ok) {
    return (
      <p className="rounded-md border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
        ✓ Mesajul a fost trimis. Îți răspundem cât de repede putem — de obicei în aceeași zi.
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
        <input name="name" placeholder="Numele tău *" className={input} />
        <input name="phone" placeholder="Telefon (opțional)" className={input} />
      </div>
      <input name="email" type="email" placeholder="Email *" className={input} />
      <textarea name="message" rows={4} placeholder="Cu ce te putem ajuta? *" className={input} />
      {state.error && <p className="text-xs text-danger">{state.error}</p>}
      <button
        disabled={pending}
        className="rounded-md bg-volt px-5 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
      >
        {pending ? "Se trimite…" : "Trimite mesajul"}
      </button>
    </form>
  );
}
