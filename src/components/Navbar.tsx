import Link from "next/link";
import { site } from "@/config/site";
import { getNavCategories } from "@/lib/services/catalog";
import { getCartSummary } from "@/lib/services/cart";
import { getSession } from "@/lib/auth/session";
import ScrollProgress from "@/components/fx/ScrollProgress";
import FloatingCallBar from "@/components/fx/FloatingCallBar";

const PAGES = [
  { href: "/servicii", label: "Servicii" },
  { href: "/despre-noi", label: "Despre noi" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
] as const;

export async function Navbar() {
  const [categories, cart, session] = await Promise.all([
    getNavCategories(),
    getCartSummary(),
    getSession(),
  ]);

  return (
    <>
      <ScrollProgress />
      <FloatingCallBar />
      <header className="sticky top-0 z-40 border-b border-paper/10 bg-ink/90 backdrop-blur">
        <div className="container-x flex h-16 items-center justify-between gap-4">
          <Link href="/" className="font-display text-lg font-bold tracking-tight text-paper">
            GSM<span className="text-volt">SHOP</span>
            <span className="ml-1 hidden text-xs font-normal text-paper/50 sm:inline">Bistrița</span>
          </Link>

          <nav className="hidden items-center gap-5 md:flex">
            {/* Products dropdown — CSS-only (hover + focus-within), no JS */}
            <div className="group relative">
              <Link
                href="/c/telefoane"
                className="flex items-center gap-1 py-5 text-sm text-paper/70 transition-colors hover:text-volt group-focus-within:text-volt"
              >
                Produse
                <span aria-hidden="true" className="text-[10px] text-paper/40 transition-transform group-hover:rotate-180">
                  ▾
                </span>
              </Link>
              <div className="invisible absolute left-1/2 top-full z-50 w-56 -translate-x-1/2 rounded-xl border border-paper/10 bg-ink-soft p-2 opacity-0 shadow-2xl shadow-black/50 transition-all duration-200 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                {categories.map((c) => (
                  <Link
                    key={c.id}
                    href={`/c/${c.slug}`}
                    className="block rounded-lg px-3 py-2 text-sm text-paper/70 transition-colors hover:bg-ink hover:text-volt"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
            {PAGES.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                className="text-sm text-paper/70 transition-colors hover:text-volt"
              >
                {p.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <form action="/cautare" method="get" className="hidden lg:block">
              <input
                name="q"
                placeholder="Caută…"
                className="w-36 rounded-md border border-paper/15 bg-ink px-3 py-1.5 text-sm text-paper placeholder:text-paper/30 transition-all focus:w-52 focus:border-volt focus:outline-none"
              />
            </form>
            <Link href="/cautare" className="text-sm text-paper/70 hover:text-volt lg:hidden">
              Caută
            </Link>
            <a
              href={`tel:${site.phoneHref}`}
              className="hidden text-sm text-paper/70 hover:text-volt xl:inline"
            >
              {site.phone}
            </a>
            <Link
              href={session ? "/cont" : "/cont/login"}
              className="text-sm text-paper/70 transition-colors hover:text-volt"
            >
              {session ? "Contul meu" : "Cont"}
            </Link>
            <Link
              href="/cos"
              className="relative rounded-md border border-paper/15 px-3 py-1.5 text-sm font-semibold text-paper transition-colors hover:border-volt hover:text-volt"
            >
              Coș
              {cart.itemCount > 0 && (
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1 text-[11px] font-bold text-ink">
                  {cart.itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile: categories + pages in one scrollable row */}
        <nav className="container-x flex gap-4 overflow-x-auto pb-2 md:hidden">
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/c/${c.slug}`}
              className="whitespace-nowrap text-sm text-paper/70 hover:text-volt"
            >
              {c.name}
            </Link>
          ))}
          <span className="text-paper/20">·</span>
          {PAGES.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="whitespace-nowrap text-sm text-paper/70 hover:text-volt"
            >
              {p.label}
            </Link>
          ))}
        </nav>
      </header>
    </>
  );
}
