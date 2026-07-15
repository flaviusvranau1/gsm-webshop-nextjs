import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Admin GSM SHOP" },
  robots: { index: false, follow: false },
};

/**
 * Admin shell. The auth guard lives in each page (requireStaff /
 * requireOwner) because the login page shares this layout segment.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ink">
      <header className="border-b border-paper/10 bg-ink-soft">
        <div className="container-x flex h-14 items-center justify-between">
          <Link href="/admin" className="font-display text-sm font-bold text-paper">
            GSM<span className="text-volt">SHOP</span>
            <span className="ml-2 rounded-sm bg-volt/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-volt">
              Admin
            </span>
          </Link>
          <nav className="flex items-center gap-4 overflow-x-auto text-sm">
            <Link href="/admin" className="text-paper/70 hover:text-volt">Panou</Link>
            <Link href="/admin/comenzi" className="text-paper/70 hover:text-volt">Comenzi</Link>
            <Link href="/admin/produse" className="text-paper/70 hover:text-volt">Produse</Link>
            <Link href="/admin/categorii" className="text-paper/70 hover:text-volt">Categorii</Link>
            <Link href="/admin/clienti" className="text-paper/70 hover:text-volt">Clienți</Link>
            <Link href="/admin/recenzii" className="text-paper/70 hover:text-volt">Recenzii</Link>
            <Link href="/admin/reduceri" className="text-paper/70 hover:text-volt">Reduceri</Link>
            <Link href="/admin/setari" className="text-paper/70 hover:text-volt">Setări</Link>
            <Link href="/" className="text-paper/40 hover:text-volt">↗ Magazin</Link>
          </nav>
        </div>
      </header>
      <main className="container-x py-6">{children}</main>
    </div>
  );
}
