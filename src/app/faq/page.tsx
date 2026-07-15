import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import Reveal from "@/components/fx/Reveal";
import { site } from "@/config/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Întrebări frecvente",
  description:
    "Răspunsuri despre livrare, plată, garanție, retur și telefoanele refurbished de la Nexus GSM.",
};

const FAQ_SECTIONS: Array<{ title: string; items: Array<{ q: string; a: string }> }> = [
  {
    title: "Livrare",
    items: [
      {
        q: "Cât durează livrarea?",
        a: "Comenzile plasate până la ora 15:00 pleacă de obicei în aceeași zi. Prin curier ajung în 1-2 zile lucrătoare oriunde în România; la easybox de regulă a doua zi.",
      },
      {
        q: "Cât costă transportul?",
        a: "Curier la adresă 19 lei, easybox 15 lei — și gratuit la comenzile peste 300 lei. Ridicarea din magazinul nostru din Bistrița este întotdeauna gratuită.",
      },
      {
        q: "Pot ridica produsul direct din magazin?",
        a: "Da — alegi „Ridicare din magazin” la finalizarea comenzii, iar noi te anunțăm imediat ce comanda e pregătită. Plătești pe loc, cash sau cu cardul.",
      },
      {
        q: "Pot verifica coletul înainte să plătesc?",
        a: "Da, oferim deschiderea coletului la livrare. Verifici produsul în fața curierului și abia apoi plătești.",
      },
    ],
  },
  {
    title: "Plată",
    items: [
      {
        q: "Ce metode de plată acceptați?",
        a: "Ramburs la curier (numerar sau card la POS-ul curierului), plată online cu cardul (Visa/Mastercard, securizat) sau plată în magazin la ridicare.",
      },
      {
        q: "Plata ramburs costă în plus?",
        a: "Da, taxa de ramburs este de 5 lei — plata online cu cardul nu are niciun cost suplimentar.",
      },
      {
        q: "Primesc factură?",
        a: "Da, factura fiscală se emite automat la fiecare comandă și o primești pe email. Pentru firme emitem factura pe CUI — completezi datele firmei la checkout, iar sistemul le verifică automat la ANAF.",
      },
    ],
  },
  {
    title: "Garanție și retur",
    items: [
      {
        q: "Ce garanție au produsele?",
        a: "Telefoanele noi au garanție 24 de luni. Telefoanele refurbished și second-hand au garanție 12 luni în magazinul nostru. Garanția e afișată clar lângă preț, la fiecare produs.",
      },
      {
        q: "Pot returna un produs?",
        a: "Da — ai dreptul legal de retragere în 14 zile calendaristice de la primire, fără să dai explicații. Produsul trebuie returnat în starea în care l-ai primit. Banii se returnează în maximum 14 zile, în contul din care ai plătit.",
      },
      {
        q: "Ce fac dacă produsul are un defect?",
        a: "Ne suni la 07XX XXX XXX sau ne scrii pe WhatsApp și rezolvăm: dacă produsul e defect la livrare (DOA, 48h), îl înlocuim direct. În garanție, reparăm sau înlocuim conform legii.",
      },
    ],
  },
  {
    title: "Telefoane refurbished și second-hand",
    items: [
      {
        q: "Ce înseamnă „refurbished”?",
        a: "Un telefon verificat complet, cu defectele remediate, curățat și testat. La fiecare bucată afișăm gradul estetic (A+ ca nou, A excelent, B foarte bun) și sănătatea bateriei — garantăm minimum 85%.",
      },
      {
        q: "Ce înseamnă „swap”?",
        a: "Un telefon nou, nepornit, dar fără accesoriile originale (vine doar cu cheița SIM). E practic nou, la un preț mai bun.",
      },
      {
        q: "Telefoanele sunt libere de rețea?",
        a: "Da, toate telefoanele vândute de noi sunt libere de rețea (neverlock) și pot fi folosite cu orice cartelă, dacă nu e specificat altfel pe pagina produsului.",
      },
      {
        q: "De unde știu că telefonul nu e furat sau blocat?",
        a: "Fiecare telefon e verificat după IMEI înainte de vânzare, iar IMEI-ul apare pe factura ta — evidența noastră e la nivel de bucată, nu doar de model.",
      },
    ],
  },
  {
    title: "Cont și comenzi",
    items: [
      {
        q: "Trebuie să-mi fac cont ca să cumpăr?",
        a: "Nu. Poți comanda ca vizitator, doar cu email și telefon. După comandă primești pe email un buton prin care îți poți crea contul cu un singur click, dacă vrei să-ți urmărești comenzile mai ușor.",
      },
      {
        q: "Cum îmi urmăresc comanda?",
        a: "Primești email la fiecare pas (confirmare, expediere). Oricând poți vedea statusul pe site cu numărul comenzii (GSM-XXXXXX) și emailul folosit — sau direct din cont, dacă ți-ai făcut unul.",
      },
    ],
  },
];

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ_SECTIONS.flatMap((s) =>
      s.items.map((i) => ({
        "@type": "Question",
        name: i.q,
        acceptedAnswer: { "@type": "Answer", text: i.a },
      })),
    ),
  };

  return (
    <>
      <Navbar />
      <main className="container-x py-10">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-volt">FAQ</p>
          <h1 className="font-display mt-1 text-4xl font-bold text-paper">Întrebări frecvente</h1>
          <p className="mt-2 max-w-2xl text-paper/60">
            Nu găsești răspunsul? Sună-ne la{" "}
            <a href={`tel:${site.phoneHref}`} className="text-volt hover:underline">
              {site.phone}
            </a>{" "}
            sau scrie-ne pe{" "}
            <a href={site.whatsapp} target="_blank" rel="noopener noreferrer" className="text-volt hover:underline">
              WhatsApp
            </a>
            .
          </p>
        </Reveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          {FAQ_SECTIONS.map((section, si) => (
            <Reveal key={section.title} delay={si * 0.06}>
              <section>
                <h2 className="font-display text-lg font-bold text-volt">{section.title}</h2>
                <div className="mt-3 space-y-2">
                  {section.items.map((item) => (
                    <details
                      key={item.q}
                      className="group rounded-xl border border-paper/10 bg-ink-soft p-4 open:border-volt/40"
                    >
                      <summary className="cursor-pointer list-none text-sm font-semibold text-paper marker:content-none group-open:text-volt">
                        {item.q}
                      </summary>
                      <p className="mt-2 text-sm leading-relaxed text-paper/70">{item.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            </Reveal>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
