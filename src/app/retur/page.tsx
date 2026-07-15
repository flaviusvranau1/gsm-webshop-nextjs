import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/config/site";
import { ReturForm } from "./ReturForm";

export const metadata: Metadata = { title: "Politica de retur" };

export default function ReturPage() {
  return (
    <LegalPage title="Politica de retur" updated="iulie 2026">
      <h2>Dreptul de retragere — 14 zile</h2>
      <p>
        Conform OUG 34/2014, ai dreptul să te retragi din contract în termen de 14 zile
        calendaristice de la data la care ai intrat în posesia produsului, fără penalități și fără
        să fie nevoie să justifici decizia.
      </p>
      <h2>Cum returnezi</h2>
      <ul>
        <li>Ne anunți în interiorul celor 14 zile: telefonic la {site.phone}, pe WhatsApp sau prin email, menționând numărul comenzii (GSM-XXXXXX).</li>
        <li>Trimiți produsul înapoi în maximum 14 zile de la anunț, la adresa magazinului: {site.address.street}, {site.address.city} — sau îl aduci direct în magazin.</li>
        <li>Costul transportului de retur este suportat de client, cu excepția produselor livrate greșit sau defecte, unde transportul e pe cheltuiala noastră.</li>
      </ul>
      <h2>Condițiile produsului returnat</h2>
      <ul>
        <li>Produsul trebuie returnat în starea în care a fost primit, cu toate accesoriile și ambalajul original, fără urme de utilizare excesivă.</li>
        <li>Telefoanele trebuie deconectate de conturi (Apple ID / cont Google / blocare activare dezactivate) — altfel returul nu poate fi procesat.</li>
        <li>Foliile de sticlă și căștile in-ear desigilate nu se pot returna, din motive de igienă, conform excepțiilor legale.</li>
        <li>Produsele cumpărate în set se returnează ca set complet.</li>
      </ul>
      <h2>Rambursarea banilor</h2>
      <p>
        Îți returnăm banii în maximum 14 zile de la primirea produsului înapoi, exclusiv prin
        transfer bancar în contul din care s-a făcut plata (măsură împotriva fraudelor). La plata
        ramburs, îți cerem un IBAN pentru rambursare.
      </p>
      <h2>Produse defecte la livrare (DOA)</h2>
      <p>
        Dacă produsul nu funcționează la primire, anunță-ne în 48 de ore — îl înlocuim direct, cu
        transportul pe cheltuiala noastră.
      </p>
      <h2>Persoane juridice</h2>
      <p>
        Dreptul legal de retragere de 14 zile se aplică doar consumatorilor persoane fizice.
        Pentru comenzile pe firmă acceptăm, la cerere, schimbul cu un produs de valoare egală sau
        mai mare.
      </p>
      <h2>Formular de retur online</h2>
      <p>
        Cel mai rapid mod de a porni returul — completezi o dată, primești instrucțiunile pe email:
      </p>
      <div className="not-prose mt-4 max-w-2xl rounded-xl border border-paper/10 bg-ink-soft p-5">
        <ReturForm />
      </div>
    </LegalPage>
  );
}
