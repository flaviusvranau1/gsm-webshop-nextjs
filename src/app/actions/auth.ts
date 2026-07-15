"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import {
  AuthError,
  consumeSetPasswordToken,
  registerUser,
  TokenError,
  verifyLogin,
} from "@/lib/services/accounts";
import { isValidRoPhone } from "@/lib/domain/validators";
import { rateLimit, RateLimitError } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";

export interface AuthState {
  error?: string;
}

const passwordSchema = z
  .string()
  .min(8, "Parola trebuie să aibă minimum 8 caractere")
  .max(72, "Parolă prea lungă");

// ── login ────────────────────────────────────────────────────────────
const loginSchema = z.object({
  email: z.string().email("Email invalid"),
  password: z.string().min(1, "Introdu parola"),
});

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  try {
    await rateLimit("login", 5);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
  }
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const user = await verifyLogin(parsed.data.email, parsed.data.password);
  if (!user) return { error: "Email sau parolă greșite." };
  await createSession({ uid: user.id, role: user.role as "CLIENT" | "STAFF" | "OWNER" });
  redirect("/cont");
}

// ── register ─────────────────────────────────────────────────────────
const registerSchema = z.object({
  firstName: z.string().trim().min(2, "Prenumele este obligatoriu"),
  lastName: z.string().trim().min(2, "Numele este obligatoriu"),
  email: z.string().email("Email invalid"),
  phone: z.string().refine(isValidRoPhone, "Telefon românesc invalid"),
  password: passwordSchema,
});

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  try {
    await rateLimit("register", 3);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
  }
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const user = await registerUser(parsed.data);
    await createSession({ uid: user.id, role: user.role as "CLIENT" | "STAFF" | "OWNER" });
  } catch (err) {
    if (err instanceof AuthError) return { error: err.message };
    console.error("[auth] register failed:", err);
    return { error: "A apărut o eroare. Încearcă din nou." };
  }
  redirect("/cont");
}

// ── set password from invoice-email token ────────────────────────────
const setPasswordSchema = z.object({
  token: z.string().min(10),
  password: passwordSchema,
});

export async function setPasswordAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  try {
    await rateLimit("set-password", 5);
  } catch (e) {
    if (e instanceof RateLimitError) return { error: e.message };
  }
  const parsed = setPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Date invalide" };
  try {
    const user = await consumeSetPasswordToken(parsed.data.token, parsed.data.password);
    await createSession({ uid: user.id, role: user.role as "CLIENT" | "STAFF" | "OWNER" });
  } catch (err) {
    if (err instanceof TokenError) {
      const msg =
        err.reason === "EXPIRED"
          ? "Linkul a expirat (72h). Plasează o comandă nouă sau creează contul manual."
          : err.reason === "USED"
            ? "Linkul a fost deja folosit. Autentifică-te."
            : "Link invalid.";
      return { error: msg };
    }
    console.error("[auth] set-password failed:", err);
    return { error: "A apărut o eroare. Încearcă din nou." };
  }
  redirect("/cont?bunvenit=1");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

// ── profile update (logged-in customers) ─────────────────────────────
const profileSchema = z.object({
  firstName: z.string().trim().min(2, "Prenumele este obligatoriu"),
  lastName: z.string().trim().min(2, "Numele este obligatoriu"),
  phone: z.string().refine(isValidRoPhone, "Telefon românesc invalid"),
  addrStreet: z.string().trim().max(120).default(""),
  addrCity: z.string().trim().max(60).default(""),
  addrCounty: z.string().trim().max(60).default(""),
  addrZip: z.string().trim().max(10).default(""),
});

export async function updateProfileAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const session = await getSession();
  if (!session) redirect("/cont/login");
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.user.update({ where: { id: session.uid }, data: parsed.data });
  revalidatePath("/cont");
  return {};
}

// ── create account straight from the order page ──────────────────────
// Demo mirror of the email button: same token flow, same landing page.
export async function createAccountFromOrderAction(formData: FormData): Promise<void> {
  const code = String(formData.get("code") ?? "").toUpperCase();
  const email = String(formData.get("email") ?? "").toLowerCase();
  const order = await db.order.findUnique({ where: { code } });
  if (!order || order.email !== email) redirect("/");
  const existing = await db.user.findUnique({ where: { email } });
  if (existing?.passwordHash) redirect("/cont/login");
  const { issueSetPasswordToken } = await import("@/lib/services/accounts");
  const token = await issueSetPasswordToken(email, code);
  redirect(`/cont/seteaza-parola?token=${encodeURIComponent(token)}`);
}

// ── wishlist toggle (used from product page) ─────────────────────────
export async function toggleWishlistAction(formData: FormData): Promise<void> {
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return;
  const session = await getSession();
  if (!session) redirect("/cont/login?redirect=wishlist");
  const existing = await db.wishlistItem.findUnique({
    where: { userId_productId: { userId: session.uid, productId } },
  });
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
  } else {
    await db.wishlistItem.create({ data: { userId: session.uid, productId } });
  }
  revalidatePath("/cont"); // wishlist is rendered on the account page
  revalidatePath("/p", "layout");
}
