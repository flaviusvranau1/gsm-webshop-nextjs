"use server";

import { z } from "zod";
import { site } from "@/config/site";
import { getEmailProvider } from "@/lib/email";
import { escapeHtml } from "@/lib/domain/html";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Numele este obligatoriu").max(80),
  email: z.string().trim().email("Email invalid"),
  phone: z.string().trim().max(20).default(""),
  message: z.string().trim().min(10, "Scrie măcar 10 caractere").max(2000),
  // honeypot — humans never see it
  website: z.string().max(0).optional().or(z.literal("")),
});

export interface ContactState {
  ok?: boolean;
  error?: string;
}

export async function contactAction(_prev: ContactState, formData: FormData): Promise<ContactState> {
  try {
    await rateLimit("contact", 3);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
  }
  const parsed = contactSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, phone, message } = parsed.data;

  await getEmailProvider().send({
    to: site.email,
    subject: `Mesaj de pe site de la ${name}`,
    html: `<p><strong>${escapeHtml(name)}</strong> (${escapeHtml(email)}${phone ? `, ${escapeHtml(phone)}` : ""}) a scris:</p><p>${escapeHtml(message)}</p>`,
  });
  return { ok: true };
}
