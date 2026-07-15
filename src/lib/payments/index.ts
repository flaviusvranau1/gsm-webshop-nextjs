import type { PaymentProvider } from "./types";
import { demoPaymentProvider } from "./mock";
import { netopiaPaymentProvider } from "./real";

/** Factory: Netopia activates automatically once both env keys exist. */
export function getPaymentProvider(): PaymentProvider {
  if (process.env.NETOPIA_API_KEY && process.env.NETOPIA_POS_SIGNATURE) {
    return netopiaPaymentProvider;
  }
  return demoPaymentProvider;
}
