import { headers } from "next/headers";

/**
 * Fixed-window in-memory rate limiter for public actions (login, register,
 * checkout, reviews). Per-process by design — HONEST LIMIT (journaled):
 * move to Redis/Upstash when the app scales past one instance.
 */

const hits = new Map<string, { count: number; resetAt: number }>();

export class RateLimitError extends Error {
  constructor() {
    super("Prea multe încercări. Așteaptă un minut și încearcă din nou.");
  }
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "local"
  );
}

/** Throws RateLimitError when `bucket` exceeds `limit` hits per `windowMs` for this IP. */
export async function rateLimit(bucket: string, limit: number, windowMs = 60_000): Promise<void> {
  const key = `${bucket}:${await clientIp()}`;
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > limit) throw new RateLimitError();
  // opportunistic cleanup so the map cannot grow unbounded
  if (hits.size > 10_000) {
    for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
  }
}
