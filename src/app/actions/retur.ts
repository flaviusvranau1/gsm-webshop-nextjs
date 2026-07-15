"use server";

import { z } from "zod";
import { site } from "@/config/site";
import { db } from "@/lib/db";
import { getEmailProvider } from "@/lib/email";
import { escapeHtml } from "@/lib/domain/html";
import { isValidOrderCode } from "@/lib/domain/order-code";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";

/**
 * Online return request (OUG 34/2014). One step beyond flax.ro: the order
 * code + email pair is VERIFIED against a real order before anything is
 * sent — no fishing with random order numbers.
 */

const IBAN_RE = /^RO\d{2}[A-Z]{4}[A-Z0-9]{16}$/;

const returSchema = z.object({
  orderCode: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase())
    .refine(isValidOrderCode, "Număr de comandă invalid (formatul e GSM-XXXXXX)"),
  email: z.string().trim().email("Email invalid"),
  ibanHolder: z.string().trim().min(3, "Titularul contului este obligatoriu").max(80),
  iban: z
    .string()
    .trim()
    .transform((s) => s.replace(/\s/g, "").toUpperCase())
    .refine((s) => IBAN_RE.test(s), "IBAN românesc invalid (RO + 22 caractere)"),
  reason: z.enum(["NU_CORESPUNDE", "DEFECT", "ALT_MOTIV"]),
  details: z.string().trim().max(1000).default(""),
  acceptTerms: z.coerce.boolean().refine((v) => v, { message: "Trebuie să accepți condițiile" }),
  // honeypot
  website: z.string().max(0).optional().or(z.literal("")),
});

const REASON_LABELS: Record<string, string> = {
  NU_CORESPUNDE: "Produsul nu corespunde așteptărilor",
  DEFECT: "Produsul este defect",
  ALT_MOTIV: "Alt motiv",
};

export interface ReturState {
  ok?: boolean;
  error?: string;
}

export async function returRequestAction(_prev: ReturState, formData: FormData): Promise<ReturState> {
  try {
    await rateLimit("retur", 3);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
  }
  const parsed = returSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  // Owner-scoped verification: the code must belong to this email.
  const order = await db.order.findUnique({ where: { code: d.orderCode } });
  if (!order || order.email !== d.email.toLowerCase()) {
    return { error: "Nu am găsit nicio comandă cu acest număr și email. Verifică-le pe amândouă." };
  }
  if (!["EXPEDIATA", "LIVRATA"].includes(order.orderStatus)) {
    return {
      error: "Comanda nu a fost încă livrată — pentru anulare sună-ne la " + site.phone + ".",
    };
  }

  const summary = `
    <p><strong>Cerere de retur</strong> pentru comanda <strong>${order.code}</strong></p>
    <ul>
      <li>Client: ${escapeHtml(order.firstName)} ${escapeHtml(order.lastName)} (${escapeHtml(order.email)}, ${escapeHtml(order.phone)})</li>
      <li>Motiv: ${REASON_LABELS[d.reason]}${d.details ? ` — ${escapeHtml(d.details)}` : ""}</li>
      <li>Rambursare către: ${escapeHtml(d.ibanHolder)}, ${escapeHtml(d.iban)}</li>
      <li>Total comandă: ${(order.totalBani / 100).toFixed(2)} lei</li>
    </ul>`;

  await getEmailProvider().send({
    to: site.email,
    subject: `RETUR solicitat — ${order.code}`,
    html: summary,
  });
  await getEmailProvider().send({
    to: order.email,
    subject: `Am primit cererea ta de retur pentru ${order.code}`,
    html: `<p>Salut, ${escapeHtml(order.firstName)}! Am înregistrat cererea de retur.</p>${summary}
      <p>Trimite produsul (complet, cu accesoriile) la: ${site.address.street}, ${site.address.city} — sau adu-l în magazin. Banii ajung în contul indicat în maximum 14 zile de la primirea produsului.</p>`,
  });

  return { ok: true };
}
