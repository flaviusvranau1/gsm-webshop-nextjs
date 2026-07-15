import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Politica de confidențialitate" };

export default function ConfidentialitatePage() {
  return (
    <LegalPage title="Politica de confidențialitate" updated="iulie 2026">
      <h2>Operatorul datelor</h2>
      <p>
        {site.legalName}, CUI {site.cui}, {site.address.street}, {site.address.city}. Pentru orice
        întrebare legată de datele tale: {site.email} sau {site.phone}.
      </p>
      <h2>Ce date prelucrăm și de ce</h2>
      <ul>
        <li><strong>Date de comandă</strong> (nume, adresă, email, telefon): pentru livrarea produselor, facturare și obligațiile legale de evidență. Temei: executarea contractului și obligația legală.</li>
        <li><strong>Date de facturare pe firmă</strong> (denumire, CUI, Reg. Com.): pentru emiterea facturii. Temei: obligație legală.</li>
        <li><strong>Cont de client</strong> (email, parolă criptată, istoricul comenzilor): pentru gestionarea contului tău. Temei: executarea contractului. Contul este opțional.</li>
        <li><strong>Recenzii</strong> (nume afișat, email): pentru publicarea recenziei după moderare. Temei: consimțământ.</li>
        <li><strong>Mesaje de contact</strong>: pentru a-ți răspunde. Temei: interes legitim.</li>
      </ul>
      <h2>Cui transmitem date</h2>
      <ul>
        <li>Firmelor de curierat — strict datele necesare livrării.</li>
        <li>Procesatorului de plăți — pentru plățile cu cardul; datele cardului NU trec niciodată prin site-ul nostru.</li>
        <li>Furnizorului de facturare și sistemului național e-Factura (ANAF) — pentru facturi, conform legii.</li>
      </ul>
      <p>Nu vindem și nu închiriem datele tale nimănui.</p>
      <h2>Cât păstrăm datele</h2>
      <p>
        Documentele contabile — conform termenelor legale (până la 10 ani). Contul de client — până
        la ștergerea lui, la cererea ta. Mesajele de contact — maximum 2 ani.
      </p>
      <h2>Drepturile tale (GDPR)</h2>
      <p>
        Ai dreptul de acces, rectificare, ștergere, restricționare, portabilitate și opoziție,
        precum și dreptul de a depune o plângere la ANSPDCP (dataprotection.ro). Scrie-ne la{" "}
        {site.email} și îți răspundem în maximum 30 de zile.
      </p>
      <h2>Securitate</h2>
      <p>
        Parolele sunt stocate criptat (hash), plățile se procesează exclusiv prin procesatori
        autorizați, iar accesul la datele comenzilor este limitat la personalul magazinului.
      </p>
    </LegalPage>
  );
}
