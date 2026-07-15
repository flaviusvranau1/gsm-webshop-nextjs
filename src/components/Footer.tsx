import Link from "next/link";
import { site } from "@/config/site";

/**
 * Footer with the Romanian legal kit: company identity, policies, ANPC
 * SAL + SOL links (Ordin ANPC 449/2022). Policy pages land in Phase 3;
 * the links and structure exist from day one.
 */
export function Footer() {
  return (
    <footer className="mt-16 border-t border-paper/10 bg-ink-soft">
      <div className="container-x grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-base font-bold text-paper">{site.name}</p>
          <p className="mt-2 text-sm text-paper/60">
            {site.address.street}, {site.address.city}, {site.address.county}
          </p>
          <p className="mt-1 text-sm text-paper/60">
            {site.legalName} · CUI {site.cui} · {site.regCom}
          </p>
          <a href={`tel:${site.phoneHref}`} className="mt-2 block text-sm text-volt">
            {site.phone}
          </a>
        </div>
        <div>
          <p className="text-sm font-semibold text-paper">Program</p>
          <ul className="mt-2 space-y-1 text-sm text-paper/60">
            {site.hours.map((h) => (
              <li key={h.days}>
                {h.days}: {h.interval}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-paper">Informații utile</p>
          <ul className="mt-2 space-y-1 text-sm text-paper/60">
            <li><Link href="/servicii" className="hover:text-volt">Servicii</Link></li>
            <li><Link href="/despre-noi" className="hover:text-volt">Despre noi</Link></li>
            <li><Link href="/faq" className="hover:text-volt">Întrebări frecvente</Link></li>
            <li><Link href="/contact" className="hover:text-volt">Contact</Link></li>
          </ul>
          <p className="mt-4 text-sm font-semibold text-paper">Informații legale</p>
          <ul className="mt-2 space-y-1 text-sm text-paper/60">
            <li><Link href="/termeni" className="hover:text-volt">Termeni și condiții</Link></li>
            <li><Link href="/retur" className="hover:text-volt">Politica de retur (14 zile)</Link></li>
            <li><Link href="/confidentialitate" className="hover:text-volt">Politica de confidențialitate</Link></li>
            <li><Link href="/cookies" className="hover:text-volt">Politica de cookies</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-paper">Soluționarea litigiilor</p>
          <ul className="mt-2 space-y-1 text-sm text-paper/60">
            <li>
              <a href="https://anpc.ro/ce-este-sal/" target="_blank" rel="noopener noreferrer" className="hover:text-volt">
                ANPC — SAL
              </a>
            </li>
            <li>
              <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noopener noreferrer" className="hover:text-volt">
                SOL — Soluționarea online a litigiilor
              </a>
            </li>
          </ul>
          {site.demoMode && (
            <p className="mt-4 rounded-md border border-volt/30 bg-volt/5 px-2 py-1 text-[11px] text-volt/90">
              DEMO — magazin demonstrativ, comenzile nu sunt reale
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-paper/10 py-4 text-center text-xs text-paper/40">
        © {new Date().getFullYear()} {site.name}. Toate drepturile rezervate.
      </div>
    </footer>
  );
}
