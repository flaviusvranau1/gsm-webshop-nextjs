"use client";

import { useActionState } from "react";
import { submitReviewAction, type ReviewState } from "@/app/actions/reviews";

const input =
  "w-full rounded-md border border-paper/15 bg-ink px-3 py-2 text-sm text-paper placeholder:text-paper/30";

export function ReviewForm({ productId, slug }: { productId: string; slug: string }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(submitReviewAction, {});

  if (state.ok) {
    return (
      <p className="mt-4 rounded-md border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
        ✓ Mulțumim! Recenzia ta apare după aprobare (verificăm manual fiecare recenzie).
      </p>
    );
  }

  return (
    <details className="mt-4 rounded-xl border border-paper/10 bg-ink-soft p-4">
      <summary className="cursor-pointer text-sm font-semibold text-paper hover:text-volt">
        Scrie o recenzie
      </summary>
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="slug" value={slug} />
        {/* honeypot — invisible to humans */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
          aria-hidden="true"
        />
        <input name="authorName" placeholder="Numele tău" className={input} />
        <input name="email" type="email" placeholder="Email (nu se publică)" className={input} />
        <label className="text-xs text-paper/60 sm:col-span-2">
          Notă:
          <select name="rating" defaultValue="5" className={`${input} mt-1`}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {"★".repeat(n)} ({n}/5)
              </option>
            ))}
          </select>
        </label>
        <textarea
          name="text"
          rows={3}
          placeholder="Cum ți se pare produsul?"
          className={`${input} sm:col-span-2`}
        />
        {state.error && <p className="text-xs text-danger sm:col-span-2">{state.error}</p>}
        <button
          disabled={pending}
          className="w-fit rounded-md bg-volt px-4 py-2 text-sm font-bold text-ink hover:bg-volt-deep disabled:opacity-50 sm:col-span-2"
        >
          {pending ? "Se trimite…" : "Trimite recenzia"}
        </button>
      </form>
    </details>
  );
}
