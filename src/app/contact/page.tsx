import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import Reveal from "@/components/fx/Reveal";
import { site } from "@/config/site";
import { ContactForm } from "./ContactForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contact",
  description: `Contactează ${site.name}: telefon, WhatsApp, program și adresă în ${site.address.city}.`,
};

export default function ContactPage() {
  return (
    <>
      <Navbar />
      <main className="container-x py-10">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-volt">Contact</p>
          <h1 className="font-display mt-1 text-4xl font-bold text-paper">
            Vorbește cu un om, <span className="text-volt">nu cu un robot</span>.
          </h1>
        </Reveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <Reveal delay={0.08}>
            <div className="space-y-4">
              <div className="rounded-xl border border-paper/10 bg-ink-soft p-5">
                <p className="text-xs font-semibold uppercase text-paper/50">Telefon / WhatsApp</p>
                <a href={`tel:${site.phoneHref}`} className="font-display mt-1 block text-2xl font-bold text-volt">
                  {site.phone}
                </a>
                <a
                  href={site.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block rounded-md border border-paper/20 px-4 py-2 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
                >
                  Scrie-ne pe WhatsApp
                </a>
              </div>

              <div className="rounded-xl border border-paper/10 bg-ink-soft p-5">
                <p className="text-xs font-semibold uppercase text-paper/50">Program</p>
                <ul className="mt-2 space-y-1 text-sm text-paper/70">
                  {site.hours.map((h) => (
                    <li key={h.days} className="flex justify-between">
                      <span>{h.days}</span>
                      <span className="font-semibold text-paper">{h.interval}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-paper/10 bg-ink-soft p-5">
                <p className="text-xs font-semibold uppercase text-paper/50">Magazin</p>
                <p className="mt-1 text-sm text-paper/70">
                  {site.address.street}, {site.address.city}, {site.address.county}
                </p>
                <a
                  href={`https://www.google.com/maps/search/${encodeURIComponent(`${site.name} ${site.address.city}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-sm text-volt hover:underline"
                >
                  Deschide în Google Maps →
                </a>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.16}>
            <div className="rounded-xl border border-paper/10 bg-ink-soft p-5">
              <h2 className="font-display text-lg font-bold text-paper">Trimite-ne un mesaj</h2>
              <p className="mb-4 mt-1 text-sm text-paper/50">
                Pentru întrebări despre produse, comenzi sau orice altceva.
              </p>
              <ContactForm />
            </div>
          </Reveal>
        </div>
      </main>
      <Footer />
    </>
  );
}
