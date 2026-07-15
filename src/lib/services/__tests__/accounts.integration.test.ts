import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "../../../generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import {
  consumeSetPasswordToken,
  issueSetPasswordToken,
  registerUser,
  TokenError,
  verifyLogin,
} from "../accounts";

const DEV_DB = path.join(process.cwd(), "prisma", "dev.db");
const TEST_DB = path.join(process.cwd(), "prisma", `test-acc-${process.pid}.db`);

let db: PrismaClient;

beforeAll(() => {
  fs.copyFileSync(DEV_DB, TEST_DB);
  db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${TEST_DB}` }) });
});

afterAll(async () => {
  await db.$disconnect();
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    const f = TEST_DB + suffix;
    if (fs.existsSync(f)) fs.rmSync(f);
  }
});

beforeEach(async () => {
  await db.setPasswordToken.deleteMany();
  await db.wishlistItem.deleteMany();
  await db.orderItem.deleteMany();
  await db.order.deleteMany();
  await db.user.deleteMany();
});

async function seedGuestOrder(email: string) {
  return db.order.create({
    data: {
      code: `GSM-T${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      paymentMethod: "RAMBURS",
      shippingMethod: "CURIER",
      email,
      phone: "+40755123456",
      firstName: "Ion",
      lastName: "Guest",
      shipStreet: "Str. X 1",
      shipCity: "Bistrița",
      shipCounty: "BN",
      subtotalBani: 10000,
      shippingBani: 1900,
      codFeeBani: 500,
      totalBani: 12400,
    },
  });
}

describe("set-password token flow (create account from invoice email)", () => {
  it("creates the user from order data and adopts the guest orders", async () => {
    const order = await seedGuestOrder("guest@test.ro");
    const raw = await issueSetPasswordToken("guest@test.ro", order.code, db);

    // tokens are stored HASHED, never in clear
    const stored = await db.setPasswordToken.findFirst();
    expect(stored?.tokenHash).not.toBe(raw);
    expect(stored?.tokenHash).toHaveLength(64); // sha256 hex

    const user = await consumeSetPasswordToken(raw, "parola-sigura-123", db);
    expect(user.email).toBe("guest@test.ro");
    expect(user.firstName).toBe("Ion"); // pulled from the order
    expect(user.phone).toBe("+40755123456");

    const adopted = await db.order.findUnique({ where: { id: order.id } });
    expect(adopted?.userId).toBe(user.id);

    // and the password actually works
    expect(await verifyLogin("guest@test.ro", "parola-sigura-123", db)).not.toBeNull();
    expect(await verifyLogin("guest@test.ro", "parola-gresita", db)).toBeNull();
  });

  it("tokens are single-use — the second consumer is rejected", async () => {
    const order = await seedGuestOrder("once@test.ro");
    const raw = await issueSetPasswordToken("once@test.ro", order.code, db);
    await consumeSetPasswordToken(raw, "parola-sigura-123", db);
    await expect(consumeSetPasswordToken(raw, "alta-parola-456", db)).rejects.toThrow(TokenError);
  });

  it("expired tokens are rejected", async () => {
    const order = await seedGuestOrder("late@test.ro");
    const raw = await issueSetPasswordToken("late@test.ro", order.code, db);
    await db.setPasswordToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(consumeSetPasswordToken(raw, "parola-sigura-123", db)).rejects.toThrow(/EXPIRED/);
    const user = await db.user.findUnique({ where: { email: "late@test.ro" } });
    expect(user).toBeNull();
  });

  it("issuing a new token invalidates the previous unused one", async () => {
    const order = await seedGuestOrder("fresh@test.ro");
    const first = await issueSetPasswordToken("fresh@test.ro", order.code, db);
    const second = await issueSetPasswordToken("fresh@test.ro", order.code, db);
    await expect(consumeSetPasswordToken(first, "parola-sigura-123", db)).rejects.toThrow(/INVALID/);
    await expect(consumeSetPasswordToken(second, "parola-sigura-123", db)).resolves.toBeTruthy();
  });

  it("garbage tokens are rejected without leaking anything", async () => {
    await expect(consumeSetPasswordToken("nu-exista", "parola-sigura-123", db)).rejects.toThrow(
      /INVALID/,
    );
  });
});

describe("register + login", () => {
  it("registration adopts existing guest orders by email", async () => {
    const order = await seedGuestOrder("manual@test.ro");
    const user = await registerUser(
      {
        email: "MANUAL@test.ro", // case-insensitive
        password: "parola-sigura-123",
        firstName: "Maria",
        lastName: "Manual",
        phone: "0744123456",
      },
      db,
    );
    const adopted = await db.order.findUnique({ where: { id: order.id } });
    expect(adopted?.userId).toBe(user.id);
  });

  it("cannot register twice with the same email", async () => {
    await registerUser(
      { email: "dup@test.ro", password: "parola-sigura-123", firstName: "A", lastName: "B", phone: "0744123456" },
      db,
    );
    await expect(
      registerUser(
        { email: "dup@test.ro", password: "alta-parola", firstName: "C", lastName: "D", phone: "0744123456" },
        db,
      ),
    ).rejects.toThrow(/deja un cont/);
  });

  it("login gives the same generic failure for wrong password and missing account", async () => {
    expect(await verifyLogin("nimeni@test.ro", "orice", db)).toBeNull();
    await registerUser(
      { email: "gen@test.ro", password: "parola-sigura-123", firstName: "A", lastName: "B", phone: "0744123456" },
      db,
    );
    expect(await verifyLogin("gen@test.ro", "gresit", db)).toBeNull();
  });
});
