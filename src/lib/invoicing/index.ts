import type { InvoicingProvider } from "./types";
import { demoInvoicingProvider } from "./mock";
import { oblioInvoicingProvider } from "./real";

/** Oblio activates automatically when all three OBLIO_* keys exist. */
export function getInvoicingProvider(): InvoicingProvider {
  if (process.env.OBLIO_EMAIL && process.env.OBLIO_API_SECRET && process.env.OBLIO_CIF) {
    return oblioInvoicingProvider;
  }
  return demoInvoicingProvider;
}
