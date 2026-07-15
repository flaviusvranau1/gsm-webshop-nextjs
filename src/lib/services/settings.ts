import type { PrismaClient } from "@/generated/prisma/client";
import { db as defaultDb } from "@/lib/db";
import { DEFAULT_SHIPPING_CONFIG, type ShippingConfig } from "@/lib/domain/cart";

/**
 * Shop settings stored as key/value with typed accessors and safe
 * fallbacks — the shop must work with an empty Setting table.
 */

const KEYS: Record<keyof ShippingConfig, string> = {
  courierBani: "shipping.courierBani",
  easyboxBani: "shipping.easyboxBani",
  freeShippingThresholdBani: "shipping.freeThresholdBani",
  codFeeBani: "shipping.codFeeBani",
};

export async function getShippingConfig(db: PrismaClient = defaultDb): Promise<ShippingConfig> {
  const rows = await db.setting.findMany({
    where: { key: { in: Object.values(KEYS) } },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const read = (key: keyof ShippingConfig): number => {
    const raw = map.get(KEYS[key]);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_SHIPPING_CONFIG[key];
  };
  return {
    courierBani: read("courierBani"),
    easyboxBani: read("easyboxBani"),
    freeShippingThresholdBani: read("freeShippingThresholdBani"),
    codFeeBani: read("codFeeBani"),
  };
}

export async function saveShippingConfig(
  config: ShippingConfig,
  db: PrismaClient = defaultDb,
): Promise<void> {
  for (const [field, key] of Object.entries(KEYS) as Array<[keyof ShippingConfig, string]>) {
    await db.setting.upsert({
      where: { key },
      create: { key, value: String(config[field]) },
      update: { value: String(config[field]) },
    });
  }
}
