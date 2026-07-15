import { z } from "zod";
import { isValidCui, isValidRoPhone } from "./validators";
import { PAYMENT_METHODS, SHIPPING_METHODS } from "./cart";

/**
 * Checkout input contract — shared by the client form (react-hook-form
 * resolver) and the server action. The server NEVER receives money values
 * from this form: totals are recomputed from the DB inside the placement
 * transaction.
 */
export const checkoutSchema = z
  .object({
    firstName: z.string().trim().min(2, "Prenumele este obligatoriu"),
    lastName: z.string().trim().min(2, "Numele este obligatoriu"),
    email: z.string().trim().email("Email invalid"),
    phone: z
      .string()
      .trim()
      .refine(isValidRoPhone, "Număr de telefon românesc invalid (ex: 0755 123 456)"),
    shippingMethod: z.enum(SHIPPING_METHODS),
    paymentMethod: z.enum(PAYMENT_METHODS),
    shipStreet: z.string().trim().default(""),
    shipCity: z.string().trim().default(""),
    shipCounty: z.string().trim().default(""),
    shipZip: z.string().trim().default(""),
    easyboxNote: z.string().trim().default(""),
    billingType: z.enum(["PF", "PJ"]).default("PF"),
    companyName: z.string().trim().default(""),
    companyCui: z.string().trim().default(""),
    companyRegCom: z.string().trim().default(""),
    companyAddress: z.string().trim().default(""),
    couponCode: z.string().trim().max(30).default(""),
    customerNote: z.string().trim().max(500).default(""),
    acceptTerms: z.coerce.boolean().refine((v) => v, {
      message: "Trebuie să accepți termenii și politica de retur",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.shippingMethod === "CURIER") {
      if (!data.shipStreet)
        ctx.addIssue({ code: "custom", path: ["shipStreet"], message: "Adresa este obligatorie" });
      if (!data.shipCity)
        ctx.addIssue({ code: "custom", path: ["shipCity"], message: "Orașul este obligatoriu" });
      if (!data.shipCounty)
        ctx.addIssue({ code: "custom", path: ["shipCounty"], message: "Județul este obligatoriu" });
    }
    if (data.shippingMethod === "EASYBOX" && !data.easyboxNote) {
      ctx.addIssue({
        code: "custom",
        path: ["easyboxNote"],
        message: "Alege lockerul easybox (oraș / punct)",
      });
    }
    // Easybox lockers can't take cash — card only.
    if (data.shippingMethod === "EASYBOX" && data.paymentMethod === "RAMBURS") {
      ctx.addIssue({
        code: "custom",
        path: ["paymentMethod"],
        message: "La easybox plata se face doar cu cardul",
      });
    }
    if (data.billingType === "PJ") {
      if (!data.companyName)
        ctx.addIssue({ code: "custom", path: ["companyName"], message: "Denumirea firmei este obligatorie" });
      if (!isValidCui(data.companyCui))
        ctx.addIssue({ code: "custom", path: ["companyCui"], message: "CUI invalid" });
    }
  });

export type CheckoutInput = z.infer<typeof checkoutSchema>;
