import { db } from "@/lib/db";
import type { EmailProvider } from "./types";

/**
 * Demo email provider: prints to the server console AND journals into
 * EmailLog so the flow is provable in the UI without any key.
 */
export const consoleEmailProvider: EmailProvider = {
  isDemo: true,
  async send(message) {
    console.log(
      `\n─── EMAIL (demo) ───\nTo: ${message.to}\nSubject: ${message.subject}\n${message.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 400)}\n────────────────────\n`,
    );
    await db.emailLog.create({
      data: { toEmail: message.to, subject: message.subject, bodyHtml: message.html },
    });
  },
};
