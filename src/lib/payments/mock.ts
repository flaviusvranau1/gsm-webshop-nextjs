import type { PaymentProvider } from "./types";

/**
 * Demo payment provider: redirects to an in-app simulated card page where
 * the payment can be approved or declined. No keys, no network, instant.
 */
export const demoPaymentProvider: PaymentProvider = {
  name: "demo",
  isDemo: true,
  async startPayment(order) {
    // The demo gateway is owner-scoped (code + email), like the order
    // page — so pass the email through, exactly as a real hosted page
    // would already know who is paying.
    return {
      redirectUrl: `/checkout/plata-demo?code=${encodeURIComponent(order.code)}&email=${encodeURIComponent(order.email)}`,
    };
  },
};
