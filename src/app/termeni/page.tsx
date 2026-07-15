import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Termeni și condiții" };

export default function TermeniPage() {
  return (
    <LegalPage title="Termeni și condiții" updated="iulie 2026">
      <h2>1. Cine suntem</h2>
      <p>
        Site-ul {site.url.replace("https://", "")} este operat de {site.legalName}, CUI {site.cui},{" "}
        {site.regCom}, cu sediul în {site.address.street}, {site.address.city},{" "}
        {site.address.county}. Contact: {site.phone}, {site.email}.
      </p>
      <h2>2. Comenzile</h2>
      <ul>
        <li>Prețurile sunt exprimate în lei (RON) și includ TVA. Costul livrării este afișat separat, înainte de finalizarea comenzii.</li>
        <li>Comanda este considerată acceptată la confirmarea trimisă pe email. Ne rezervăm dreptul de a anula comenzi în caz de erori evidente de preț sau stoc, cu anunțarea imediată a clientului și returnarea integrală a sumelor încasate.</li>
        <li>Reducerile afișate respectă Legea 148/2023 (Omnibus): prețul tăiat este cel mai mic preț practicat în ultimele 30 de zile.</li>
        <li>Stocurile afișate sunt reale, la nivel de bucată. La telefoane, evidența se ține pe IMEI, iar IMEI-ul vândut apare pe factură.</li>
      </ul>
      <h2>3. Plata și facturarea</h2>
      <ul>
        <li>Metode de plată: ramburs la livrare, card online (procesator autorizat), plată la ridicarea din magazin.</li>
        <li>Factura fiscală se emite automat pentru fiecare comandă și se transmite pe email, precum și în sistemul național e-Factura, conform legii.</li>
      </ul>
      <h2>4. Garanții</h2>
      <ul>
        <li>Produsele noi beneficiază de garanția legală de conformitate de 24 de luni (OUG 140/2021).</li>
        <li>Produsele refurbished / second-hand beneficiază de garanție de 12 luni, conform legii care permite reducerea la minimum 1 an pentru bunuri de ocazie.</li>
        <li>Garanția nu acoperă defectele cauzate de utilizare necorespunzătoare, lovituri, contact cu lichide sau intervenții neautorizate.</li>
      </ul>
      <h2>5. Retur</h2>
      <p>
        Dreptul de retragere în 14 zile este detaliat în <a href="/retur">Politica de retur</a>.
      </p>
      <h2>6. Soluționarea litigiilor</h2>
      <p>
        Încercăm întâi să rezolvăm orice problemă direct — sună-ne. Ai la dispoziție și platforma
        SAL a ANPC (<a href="https://anpc.ro/ce-este-sal/" rel="noopener noreferrer" target="_blank">anpc.ro/ce-este-sal</a>)
        și platforma europeană SOL (<a href="https://ec.europa.eu/consumers/odr" rel="noopener noreferrer" target="_blank">ec.europa.eu/consumers/odr</a>).
        Litigiile nesoluționate amiabil sunt de competența instanțelor din România.
      </p>
      <h2>7. Proprietate intelectuală și date</h2>
      <p>
        Conținutul site-ului aparține operatorului. Prelucrarea datelor personale este descrisă în{" "}
        <a href="/confidentialitate">Politica de confidențialitate</a> și{" "}
        <a href="/cookies">Politica de cookies</a>.
      </p>
    </LegalPage>
  );
}
