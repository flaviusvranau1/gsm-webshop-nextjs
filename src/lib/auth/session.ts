import { cache } from "react";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

/**
 * JWT-cookie sessions (jose HS256). Stateless by design for the demo —
 * the hardening notes record the revocation limitation honestly.
 */

const COOKIE = "session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface Session {
  uid: string;
  role: "CLIENT" | "STAFF" | "OWNER";
}

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set (see .env.example)");
  return new TextEncoder().encode(s);
}

export async function createSession(session: Session): Promise<void> {
  const jwt = await new SignJWT({ role: session.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.uid)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const store = await cookies();
  store.set(COOKIE, jwt, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: MAX_AGE,
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
}

/** cache(): verified once per request even if several components ask. */
export const getSession = cache(async (): Promise<Session | null> => {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const role = payload.role;
    if (!payload.sub || (role !== "CLIENT" && role !== "STAFF" && role !== "OWNER")) return null;
    return { uid: payload.sub, role };
  } catch {
    return null;
  }
});

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}
