import { db } from "@/lib/db";
import type { EmailProvider } from "./types";

/**
 * Resend provider (go-live): plain REST, no SDK. Activates when
 * RESEND_API_KEY exists. EMAIL_FROM must be a sender on a domain verified
 * in the Resend dashboard, otherwise Resend rejects with 403.
 * Callers already treat send() as best-effort, so failures throw loudly.
 */
const ENDPOINT = "https://api.resend.com/emails";

export const resendEmailProvider: EmailProvider = {
  isDemo: false,
  async send(message) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "GSM Shop Bistrița <onboarding@resend.dev>",
        to: message.to,
        subject: message.subject,
        html: message.html,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Resend ${res.status}: ${detail.slice(0, 300)}`);
    }
    // Same audit trail as demo mode, so the admin email journal stays
    // complete in production.
    await db.emailLog.create({
      data: { toEmail: message.to, subject: message.subject, bodyHtml: message.html },
    });
  },
};
