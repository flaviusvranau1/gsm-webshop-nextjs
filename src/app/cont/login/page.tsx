"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthState } from "@/app/actions/auth";

export default function LoginPage() {
  const [state, action, pending] = useActionState<AuthState, FormData>(loginAction, {});
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="w-full max-w-sm rounded-2xl border border-paper/15 bg-ink-soft p-8">
        <h1 className="font-display text-2xl font-bold text-paper">Autentificare</h1>
        <form action={action} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-paper/60">Email</label>
            <input
              name="email"
              type="email"
              required
              className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-paper/60">Parolă</label>
            <input
              name="password"
              type="password"
              required
              className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
            />
          </div>
          {state.error && <p className="text-xs text-danger">{state.error}</p>}
          <button
            disabled={pending}
            className="w-full rounded-md bg-volt px-4 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
          >
            {pending ? "Se conectează…" : "Intră în cont"}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-paper/50">
          Nu ai cont?{" "}
          <Link href="/cont/creare" className="text-volt hover:underline">
            Creează unul
          </Link>{" "}
          · <Link href="/" className="hover:text-volt">Înapoi la magazin</Link>
        </p>
      </div>
    </main>
  );
}
