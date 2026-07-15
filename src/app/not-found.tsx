import Link from "next/link";
import { site } from "@/config/site";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-ink p-6 text-center">
      <p className="font-display text-7xl font-bold text-volt">404</p>
      <h1 className="font-display mt-2 text-2xl font-bold text-paper">
        Pagina asta nu există (sau produsul nu mai e în catalog)
      </h1>
      <p className="mt-2 max-w-md text-sm text-paper/60">
        Nu-i nimic — telefoanele sunt tot aici. Iar dacă știi exact ce cauți și nu-l găsești,
        sună-ne și ți-l aducem la comandă.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-full bg-volt px-6 py-3 text-sm font-bold text-ink hover:bg-volt-deep"
        >
          Înapoi acasă
        </Link>
        <Link
          href="/c/telefoane"
          className="rounded-full border border-paper/20 px-6 py-3 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
        >
          Vezi telefoanele
        </Link>
        <a
          href={`tel:${site.phoneHref}`}
          className="rounded-full border border-paper/20 px-6 py-3 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
        >
          {site.phone}
        </a>
      </div>
    </main>
  );
}
