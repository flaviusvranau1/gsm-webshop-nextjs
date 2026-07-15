"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthState } from "@/app/actions/auth";

const input =
  "w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper";
const label = "mb-1 block text-xs font-semibold text-paper/60";

export default function RegisterPage() {
  const [state, action, pending] = useActionState<AuthState, FormData>(registerAction, {});
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="w-full max-w-sm rounded-2xl border border-paper/15 bg-ink-soft p-8">
        <h1 className="font-display text-2xl font-bold text-paper">Creează cont</h1>
        <form action={action} className="mt-6 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={label}>Prenume</label>
              <input name="firstName" required className={input} />
            </div>
            <div>
              <label className={label}>Nume</label>
              <input name="lastName" required className={input} />
            </div>
          </div>
          <div>
            <label className={label}>Email</label>
            <input name="email" type="email" required className={input} />
          </div>
          <div>
            <label className={label}>Telefon</label>
            <input name="phone" required className={input} placeholder="0755 123 456" />
          </div>
          <div>
            <label className={label}>Parolă (min. 8 caractere)</label>
            <input name="password" type="password" required minLength={8} className={input} />
          </div>
          {state.error && <p className="text-xs text-danger">{state.error}</p>}
          <button
            disabled={pending}
            className="w-full rounded-md bg-volt px-4 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
          >
            {pending ? "Se creează…" : "Creează contul"}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-paper/50">
          Ai deja cont?{" "}
          <Link href="/cont/login" className="text-volt hover:underline">
            Autentifică-te
          </Link>
        </p>
      </div>
    </main>
  );
}
