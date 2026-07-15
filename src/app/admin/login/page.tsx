"use client";

import { useActionState } from "react";
import { adminLoginAction } from "@/app/actions/admin";
import type { AuthState } from "@/app/actions/auth";

export default function AdminLoginPage() {
  const [state, action, pending] = useActionState<AuthState, FormData>(adminLoginAction, {});
  return (
    <div className="mx-auto mt-16 w-full max-w-sm rounded-2xl border border-paper/15 bg-ink-soft p-8">
      <h1 className="font-display text-xl font-bold text-paper">Autentificare personal</h1>
      <p className="mt-1 text-xs text-paper/50">
        Doar pentru echipa magazinului. Cont demo: admin@nexusgsm.example / admin-demo-123
      </p>
      <form action={action} className="mt-5 space-y-3">
        <input
          name="email"
          type="email"
          required
          placeholder="email"
          className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
        />
        <input
          name="password"
          type="password"
          required
          placeholder="parolă"
          className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
        />
        {state.error && <p className="text-xs text-danger">{state.error}</p>}
        <button
          disabled={pending}
          className="w-full rounded-md bg-volt px-4 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
        >
          {pending ? "Se conectează…" : "Intră în admin"}
        </button>
      </form>
    </div>
  );
}
