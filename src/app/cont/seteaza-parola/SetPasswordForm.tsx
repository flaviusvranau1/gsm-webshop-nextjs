"use client";

import Link from "next/link";
import { useActionState } from "react";
import { setPasswordAction, type AuthState } from "@/app/actions/auth";

export function SetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(setPasswordAction, {});

  if (!token) {
    return (
      <p className="mt-4 text-sm text-danger">
        Link invalid — deschide linkul „Creează-ți cont&rdquo; din emailul cu factura.{" "}
        <Link href="/cont/creare" className="text-volt underline">
          Sau creează contul manual
        </Link>
        .
      </p>
    );
  }

  return (
    <form action={action} className="mt-5 space-y-3">
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="mb-1 block text-xs font-semibold text-paper/60">
          Parolă nouă (min. 8 caractere)
        </label>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          className="w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper"
        />
      </div>
      {state.error && <p className="text-xs text-danger">{state.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-md bg-volt px-4 py-2.5 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
      >
        {pending ? "Se creează…" : "Creează contul"}
      </button>
    </form>
  );
}
