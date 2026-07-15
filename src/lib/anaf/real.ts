import type { AnafProvider } from "./types";

/**
 * Live ANAF web service v9 (public, no key): POST a list of {cui, data}
 * and read back registered company data. ~1 req/sec limit — called only
 * on explicit "Verifică CUI" user action, never in a loop.
 */
const ENDPOINT = "https://webservicesp.anaf.ro/PlatitorTvaRest/api/v9/ws/tva";

export const realAnafProvider: AnafProvider = {
  isDemo: false,
  async lookupCui(cui) {
    const body = JSON.stringify([
      { cui: Number(cui), data: new Date().toISOString().slice(0, 10) },
    ]);
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`ANAF ${res.status}`);
    const json = (await res.json()) as {
      found?: Array<{
        date_generale?: { denumire?: string; adresa?: string; nrRegCom?: string };
        inregistrare_scop_Tva?: { scpTVA?: boolean };
      }>;
    };
    const hit = json.found?.[0];
    if (!hit?.date_generale?.denumire) return { found: false };
    return {
      found: true,
      name: hit.date_generale.denumire,
      regCom: hit.date_generale.nrRegCom,
      address: hit.date_generale.adresa,
      vatPayer: hit.inregistrare_scop_Tva?.scpTVA ?? false,
    };
  },
};
