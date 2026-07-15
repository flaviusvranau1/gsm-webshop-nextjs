import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Politica de cookies" };

export default function CookiesPage() {
  return (
    <LegalPage title="Politica de cookies" updated="iulie 2026">
      <h2>Ce cookies folosim</h2>
      <p>
        Folosim un număr minim de cookies, toate <strong>strict necesare</strong> funcționării
        site-ului — motiv pentru care nu îți cerem consimțământ printr-un banner:
      </p>
      <ul>
        <li>
          <strong>cart_token</strong> — ține minte coșul tău de cumpărături între vizite (30 de
          zile).
        </li>
        <li>
          <strong>session</strong> — te menține autentificat în contul tău, dacă ți-ai creat unul
          (30 de zile).
        </li>
      </ul>
      <h2>Ce NU folosim</h2>
      <ul>
        <li>Cookies de urmărire sau publicitate.</li>
        <li>Cookies ale terților (rețele sociale, rețele de advertising).</li>
        <li>Instrumente de analiză care te identifică personal.</li>
      </ul>
      <p>
        Dacă vom introduce vreodată cookies neesențiale (de exemplu statistici de trafic), îți vom
        cere întâi acordul printr-un banner cu opțiune reală de refuz, conform legislației.
      </p>
      <h2>Cum le poți controla</h2>
      <p>
        Poți șterge sau bloca cookies din setările browserului. Fără cookie-ul de coș, produsele
        adăugate nu pot fi ținute minte; fără cel de sesiune, contul nu te poate ține autentificat.
      </p>
    </LegalPage>
  );
}
