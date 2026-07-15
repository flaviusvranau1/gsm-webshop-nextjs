import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import Reveal from "@/components/fx/Reveal";
import SpotlightCard from "@/components/fx/SpotlightCard";
import { site } from "@/config/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Servicii",
  description:
    "Ce facem pentru tine la Nexus GSM: consultanță la alegerea telefonului, montaj folie, configurare, transfer de date și verificare completă la refurbished.",
};

const SERVICES = [
  {
    title: "Consultanță onestă la alegere",
    text: "Ne spui bugetul și ce faci cu telefonul — îți recomandăm exact modelul potrivit, chiar dacă e cel mai ieftin din vitrină. Vrem să te întorci, nu să te păcălim o dată.",
  },
  {
    title: "Montaj folie de sticlă",
    text: "Cumperi folia de la noi, montajul e gratuit, pe loc, fără bule. Aducem și folii pentru modele mai rare, la comandă.",
  },
  {
    title: "Configurare și transfer de date",
    text: "Îți mutăm contactele, pozele și aplicațiile de pe telefonul vechi pe cel nou și îl predăm gata configurat — cu contul tău, nu al nostru.",
  },
  {
    title: "Verificare completă la refurbished",
    text: "Fiecare telefon refurbished trece printr-o verificare pe puncte: ecran, baterie (minimum 85%), camere, difuzoare, microfoane, senzori, IMEI. Primești fișa lui, nu promisiuni.",
  },
  {
    title: "Diagnosticare în magazin",
    text: "Telefonul face figuri? Adu-l la noi — ne uităm gratuit și îți spunem sincer ce are și cât ar costa rezolvarea, înainte să decizi orice.",
  },
  {
    title: "Comenzi speciale",
    text: "Nu găsești pe site modelul, culoarea sau husa dorită? Sună-ne — îl aducem pentru tine, de obicei în câteva zile lucrătoare.",
  },
];

export default function ServicesPage() {
  return (
    <>
      <Navbar />
      <main className="container-x py-10">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-volt">Servicii</p>
          <h1 className="font-display mt-1 max-w-3xl text-4xl font-bold leading-tight text-paper md:text-5xl">
            Nu vindem doar cutii. <span className="text-volt">Te ajutăm cap-coadă</span>.
          </h1>
          <p className="mt-3 max-w-2xl text-paper/60">
            Toate serviciile de mai jos le găsești în magazinul nostru din {site.address.city} —
            iar la unele nici nu trebuie să ne suni înainte, doar treci pe la noi.
          </p>
        </Reveal>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal key={s.title} delay={(i % 3) * 0.07}>
              <SpotlightCard className="h-full rounded-xl">
                <div className="flex h-full flex-col rounded-xl border border-paper/10 bg-ink-soft p-6">
                  <p className="font-display text-base font-bold text-volt">{s.title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-paper/70">{s.text}</p>
                </div>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>

        <Reveal delay={0.2}>
          <div className="mt-12 flex flex-wrap items-center gap-4 rounded-2xl border border-volt/30 bg-volt/5 p-6">
            <div className="flex-1">
              <p className="font-display text-lg font-bold text-paper">
                Ai o întrebare sau o situație anume?
              </p>
              <p className="mt-1 text-sm text-paper/60">
                Cel mai rapid răspuns îl primești la telefon sau pe WhatsApp.
              </p>
            </div>
            <a
              href={`tel:${site.phoneHref}`}
              className="rounded-full bg-volt px-6 py-3 text-sm font-bold text-ink hover:bg-volt-deep"
            >
              {site.phone}
            </a>
            <a
              href={site.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-paper/20 px-6 py-3 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
            >
              WhatsApp
            </a>
            <Link
              href="/faq"
              className="rounded-full border border-paper/20 px-6 py-3 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
            >
              Vezi FAQ
            </Link>
          </div>
        </Reveal>
      </main>
      <Footer />
    </>
  );
}
