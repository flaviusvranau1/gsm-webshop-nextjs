"use client";

import { useActionState } from "react";
import { updateProfileAction, type AuthState } from "@/app/actions/auth";

const input = "w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper";
const label = "mb-1 block text-xs font-semibold text-paper/60";

export function ProfileForm({
  user,
}: {
  user: {
    firstName: string;
    lastName: string;
    phone: string;
    addrStreet: string;
    addrCity: string;
    addrCounty: string;
    addrZip: string;
  };
}) {
  const [state, action, pending] = useActionState<AuthState, FormData>(updateProfileAction, {});

  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-xs font-semibold text-volt hover:underline">
        Editează datele
      </summary>
      <form action={action} className="mt-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={label}>Prenume</label>
            <input name="firstName" defaultValue={user.firstName} className={input} />
          </div>
          <div>
            <label className={label}>Nume</label>
            <input name="lastName" defaultValue={user.lastName} className={input} />
          </div>
        </div>
        <div>
          <label className={label}>Telefon</label>
          <input name="phone" defaultValue={user.phone} className={input} />
        </div>
        <div>
          <label className={label}>Stradă, nr., bloc, ap.</label>
          <input name="addrStreet" defaultValue={user.addrStreet} className={input} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <input name="addrCity" defaultValue={user.addrCity} placeholder="Oraș" className={input} />
          <input name="addrCounty" defaultValue={user.addrCounty} placeholder="Județ" className={input} />
          <input name="addrZip" defaultValue={user.addrZip} placeholder="Cod poștal" className={input} />
        </div>
        {state.error && <p className="text-xs text-danger">{state.error}</p>}
        <button
          disabled={pending}
          className="rounded-md bg-volt px-4 py-2 text-xs font-bold text-ink hover:bg-volt-deep disabled:opacity-50"
        >
          {pending ? "Se salvează…" : "Salvează"}
        </button>
      </form>
    </details>
  );
}
