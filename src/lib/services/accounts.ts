import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { PrismaClient } from "@/generated/prisma/client";
import { db as defaultDb } from "@/lib/db";

/**
 * Accounts service: registration, login, and the signature flow —
 * "create your account from the invoice email": the guest buyer receives
 * a single-use hashed token; setting a password creates the account from
 * the order's own data and adopts all past orders with that email.
 */

const TOKEN_TTL_HOURS = 72;

function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function issueSetPasswordToken(
  email: string,
  orderCode: string,
  db: PrismaClient = defaultDb,
): Promise<string> {
  const raw = randomBytes(32).toString("base64url");
  const normalized = email.toLowerCase();
  // A fresh token invalidates all previous unused ones for this email.
  await db.setPasswordToken.deleteMany({ where: { email: normalized, usedAt: null } });
  await db.setPasswordToken.create({
    data: {
      tokenHash: hashToken(raw),
      email: normalized,
      orderCode,
      expiresAt: new Date(Date.now() + TOKEN_TTL_HOURS * 3600_000),
    },
  });
  return raw;
}

export class TokenError extends Error {
  constructor(public readonly reason: "INVALID" | "EXPIRED" | "USED") {
    super(reason);
  }
}

/**
 * Consume a set-password token: single-use, expiring. Creates (or
 * completes) the user from their most recent order and adopts all orders
 * placed with that email. Returns the user for session creation.
 */
export async function consumeSetPasswordToken(
  rawToken: string,
  password: string,
  db: PrismaClient = defaultDb,
) {
  const record = await db.setPasswordToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
  });
  if (!record) throw new TokenError("INVALID");
  if (record.usedAt) throw new TokenError("USED");
  if (record.expiresAt < new Date()) throw new TokenError("EXPIRED");

  // Guarded single-use: only the first concurrent consumer proceeds.
  const claimed = await db.setPasswordToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count === 0) throw new TokenError("USED");

  const passwordHash = await bcrypt.hash(password, 10);
  const lastOrder = await db.order.findFirst({
    where: { email: record.email },
    orderBy: { createdAt: "desc" },
  });

  const user = await db.user.upsert({
    where: { email: record.email },
    create: {
      email: record.email,
      passwordHash,
      firstName: lastOrder?.firstName ?? "",
      lastName: lastOrder?.lastName ?? "",
      phone: lastOrder?.phone ?? "",
      addrStreet: lastOrder?.shipStreet ?? "",
      addrCity: lastOrder?.shipCity ?? "",
      addrCounty: lastOrder?.shipCounty ?? "",
      addrZip: lastOrder?.shipZip ?? "",
    },
    update: { passwordHash },
  });

  await db.order.updateMany({
    where: { email: record.email, userId: null },
    data: { userId: user.id },
  });

  return user;
}

export class AuthError extends Error {}

export async function registerUser(
  input: { email: string; password: string; firstName: string; lastName: string; phone: string },
  db: PrismaClient = defaultDb,
) {
  const email = input.email.toLowerCase();
  const existing = await db.user.findUnique({ where: { email } });
  if (existing?.passwordHash) {
    throw new AuthError("Există deja un cont cu acest email. Autentifică-te.");
  }
  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await db.user.upsert({
    where: { email },
    create: { email, passwordHash, firstName: input.firstName, lastName: input.lastName, phone: input.phone },
    update: { passwordHash, firstName: input.firstName, lastName: input.lastName, phone: input.phone },
  });
  await db.order.updateMany({ where: { email, userId: null }, data: { userId: user.id } });
  return user;
}

export async function verifyLogin(
  email: string,
  password: string,
  db: PrismaClient = defaultDb,
) {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  // Constant-shape response: same error whether the account or the
  // password is wrong (no account enumeration).
  if (!user?.passwordHash) return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  return ok ? user : null;
}
