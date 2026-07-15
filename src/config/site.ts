/**
 * Single source of truth for the shop's identity.
 * This public showcase uses a FICTIONAL demo brand ("Nexus GSM"); swapping
 * in a real client's data at go-live is a single edit to this file (+ env keys).
 */
export const site = {
  name: "Nexus GSM",
  legalName: "Nexus GSM Demo SRL",
  cui: "RO00000000",
  regCom: "J06/000/2000",
  address: {
    street: "Str. Exemplu nr. 1",
    city: "Bistrița",
    county: "Bistrița-Năsăud",
    zip: "420000",
  },
  phone: "07XX XXX XXX",
  phoneHref: "+40712345678",
  whatsapp: "https://wa.me/40712345678",
  email: "contact@example.com",
  facebook: "https://www.facebook.com/",
  googleRating: 3.6,
  hours: [
    { days: "Luni – Vineri", interval: "09:00 – 18:00" },
    { days: "Sâmbătă", interval: "09:00 – 12:00" },
    { days: "Duminică", interval: "Închis" },
  ],
  url: "https://example.com",
  demoMode: false,
} as const;

export type Site = typeof site;
