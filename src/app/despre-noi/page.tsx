import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import Reveal from "@/components/fx/Reveal";
import SpotlightCard from "@/components/fx/SpotlightCard";
import Counter from "@/components/fx/Counter";
import { site } from "@/config/site";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Despre noi",
  description: `${site.name} — magazin GSM din centrul Bistriței: telefoane noi și refurbished, accesorii și consultanță onestă.`,
};

export default async function AboutPage() {
  const productCount = await db.product.count({ where: { status: "ACTIV" } });

  return (
    <>
      <Navbar />
      <main className="container-x py-10">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-volt">Despre noi</p>
          <h1 className="font-display mt-1 max-w-3xl text-4xl font-bold leading-tight text-paper md:text-5xl">
            Magazinul de telefoane din {site.address.city} unde primești
            <span className="text-volt"> exact ce ți se promite</span>.
          </h1>
        </Reveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <Reveal delay={0.1}>
            <div className="space-y-4 text-paper/70 leading-relaxed">
              <p>
                Suntem un magazin GSM local, din inima Bistriței. Vindem telefoane noi și
                refurbished, huse, folii și accesorii — și, mai ales, vindem pe bune: fiecare
                telefon care iese pe ușa noastră e verificat bucată cu bucată, cu garanția
                scrisă lângă preț, nu ascunsă în subsolul paginii.
              </p>
              <p>
                La telefoanele refurbished și second-hand mergem un pas mai departe decât
                majoritatea: afișăm gradul estetic al fiecărei bucăți și sănătatea reală a
                bateriei — garantat minimum 85%. Evidența noastră e pe IMEI, la nivel de bucată,
                iar IMEI-ul apare pe factura ta.
              </p>
              <p>
                Dacă ești din zonă, cel mai simplu e să treci pe la noi: vezi produsul, îl ții în
                mână, primești un sfat onest — inclusiv „nu-l lua pe ăsta, ia-l pe celălalt, e
                mai bun pentru tine”. Dacă nu, comanzi online și primești coletul prin curier
                sau easybox, cu posibilitatea de a-l deschide înainte să plătești.
              </p>
              <p className="text-paper">
                Ne găsești la{" "}
                <a href={`tel:${site.phoneHref}`} className="text-volt hover:underline">
                  {site.phone}
                </a>{" "}
                — de luni până vineri 9:00–18:00, sâmbăta 9:00–12:00.
              </p>
            </div>
          </Reveal>

          <div className="space-y-4">
            {[
              { value: productCount, suffix: "", label: "produse active în stoc" },
              { value: 24, suffix: " luni", label: "garanție la telefoanele noi" },
              { value: 85, suffix: "%", label: "sănătatea minimă a bateriei la refurbished" },
              { value: 14, suffix: " zile", label: "drept de retur, fără întrebări" },
            ].map((s, i) => (
              <Reveal key={s.label} delay={0.15 + i * 0.07}>
                <SpotlightCard className="rounded-xl">
                  <div className="rounded-xl border border-paper/10 bg-ink-soft p-5">
                    <p className="font-display text-3xl font-bold text-volt">
                      <Counter value={s.value} suffix={s.suffix} />
                    </p>
                    <p className="mt-1 text-sm text-paper/60">{s.label}</p>
                  </div>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </div>

        <Reveal delay={0.2}>
          <div className="mt-12 flex flex-wrap items-center gap-4 rounded-2xl border border-volt/30 bg-volt/5 p-6">
            <div className="flex-1">
              <p className="font-display text-lg font-bold text-paper">
                Vino să ne cunoști — sau începe cu telefoanele.
              </p>
              <p className="mt-1 text-sm text-paper/60">
                {site.address.street}, {site.address.city} · {site.phone}
              </p>
            </div>
            <Link
              href="/c/telefoane"
              className="rounded-full bg-volt px-6 py-3 text-sm font-bold text-ink hover:bg-volt-deep"
            >
              Vezi telefoanele
            </Link>
            <Link
              href="/contact"
              className="rounded-full border border-paper/20 px-6 py-3 text-sm font-semibold text-paper hover:border-volt hover:text-volt"
            >
              Contact
            </Link>
          </div>
        </Reveal>
      </main>
      <Footer />
    </>
  );
}
