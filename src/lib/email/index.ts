import type { EmailProvider } from "./types";
import { consoleEmailProvider } from "./mock";
import { resendEmailProvider } from "./real";

/** Resend activates automatically when RESEND_API_KEY exists (go-live). */
export function getEmailProvider(): EmailProvider {
  if (process.env.RESEND_API_KEY) return resendEmailProvider;
  return consoleEmailProvider;
}
