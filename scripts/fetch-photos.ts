/**
 * Fetch a real, commercially-licensed photo for every product via the
 * Openverse API (CC/PD images, mostly Wikimedia/Flickr), optimize it with
 * sharp (1200px WebP) and point the product's image at it.
 *
 * One-off ops script: npx tsx scripts/fetch-photos.ts
 * Writes docs/photo-credits.md with source + license for each image
 * (attribution kept even where not strictly required).
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" }),
});

const QUERIES: Record<string, string[]> = {
  "iphone-15": ["iphone 15 phone", "iphone 15"],
  "iphone-15-pro": ["iphone 15 pro", "iphone 15 pro titanium"],
  "iphone-14-refurbished": ["iphone 14 phone", "iphone 14"],
  "iphone-13-refurbished": ["iphone 13 phone", "iphone 13"],
  "samsung-galaxy-s24": ["samsung galaxy s24", "samsung galaxy s23 phone"],
  "samsung-galaxy-s23-swap": ["samsung galaxy s23", "samsung galaxy smartphone"],
  "samsung-galaxy-a55": ["samsung galaxy a54", "samsung galaxy smartphone back"],
  "xiaomi-redmi-note-13-pro": ["redmi note smartphone", "xiaomi smartphone"],
  "google-pixel-8-second-hand": ["google pixel 8", "google pixel phone"],
  "husa-silicon-iphone-15": ["iphone silicone case", "smartphone case"],
  "husa-magsafe-transparenta-iphone-15-15-pro": ["clear iphone case", "transparent phone case"],
  "husa-piele-iphone-15-pro": ["leather phone case", "leather iphone case"],
  "folie-sticla-securizata-iphone-15-15-pro": ["tempered glass screen protector", "screen protector phone"],
  "folie-sticla-iphone-13-14": ["screen protector smartphone", "phone tempered glass"],
  "husa-silicon-galaxy-s24": ["samsung phone case", "smartphone silicone case"],
  "folie-sticla-galaxy-s24": ["smartphone screen protector glass", "screen protector"],
  "husa-carbon-redmi-note-13-pro": ["black phone case", "carbon phone case"],
  "husa-book-galaxy-a55": ["phone wallet case", "flip phone case"],
  "folie-hidrogel-pixel-8": ["phone screen film", "applying screen protector"],
  "incarcator-usb-c-20w": ["usb c charger", "phone charger adapter"],
  "incarcator-gan-65w-dual-usb-c": ["gan charger", "usb c power adapter"],
  "cablu-usb-c-lightning-1m": ["lightning cable", "iphone charging cable"],
  "cablu-usb-c-usb-c-60w-2m": ["usb c cable", "usb type c cable"],
  "powerbank-10-000-mah-22-5w": ["power bank", "portable charger powerbank"],
  "incarcator-wireless-magsafe-15w": ["magsafe charger", "wireless phone charger"],
  "apple-airpods-pro-2-usb-c": ["airpods pro", "apple airpods"],
  "xiaomi-redmi-buds-4-pro": ["wireless earbuds case", "bluetooth earbuds"],
  "boxa-portabila-jbl-go-4": ["jbl portable speaker", "bluetooth speaker"],
  "apple-watch-se-2-44mm": ["apple watch", "apple watch wrist"],
  "galaxy-watch-6-refurbished": ["samsung galaxy watch", "smartwatch round"],
  "curea-silicon-apple-watch-44-45mm": ["apple watch band", "watch strap silicone"],
};


// The photo TITLE must contain at least one of these tokens (lowercase) —
// full-text matching alone returns unrelated event photos, birds, etc.
const REQUIRED: Record<string, string[]> = {
  "iphone-15": ["iphone 15"],
  "iphone-15-pro": ["iphone 15 pro"],
  "iphone-14-refurbished": ["iphone 14", "iphone 13", "iphone"],
  "iphone-13-refurbished": ["iphone 13", "iphone 12", "iphone"],
  "samsung-galaxy-s24": ["galaxy s24", "galaxy s23", "galaxy s"],
  "samsung-galaxy-s23-swap": ["galaxy s23", "galaxy s22", "galaxy s"],
  "samsung-galaxy-a55": ["galaxy a5", "galaxy a", "samsung galaxy"],
  "xiaomi-redmi-note-13-pro": ["redmi", "xiaomi"],
  "google-pixel-8-second-hand": ["pixel 8", "pixel"],
  "husa-silicon-iphone-15": ["case", "silicone"],
  "husa-magsafe-transparenta-iphone-15-15-pro": ["clear case", "case"],
  "husa-piele-iphone-15-pro": ["leather case", "leather"],
  "folie-sticla-securizata-iphone-15-15-pro": ["screen protector", "tempered glass"],
  "folie-sticla-iphone-13-14": ["screen protector", "tempered glass"],
  "husa-silicon-galaxy-s24": ["case", "cover"],
  "folie-sticla-galaxy-s24": ["screen protector", "tempered glass", "glass"],
  "husa-carbon-redmi-note-13-pro": ["case", "cover"],
  "husa-book-galaxy-a55": ["wallet case", "flip case", "case"],
  "folie-hidrogel-pixel-8": ["screen protector", "protector", "film"],
  "incarcator-usb-c-20w": ["charger", "adapter"],
  "incarcator-gan-65w-dual-usb-c": ["charger", "adapter", "gan"],
  "cablu-usb-c-lightning-1m": ["lightning", "cable"],
  "cablu-usb-c-usb-c-60w-2m": ["usb", "cable"],
  "powerbank-10-000-mah-22-5w": ["power bank", "powerbank", "battery"],
  "incarcator-wireless-magsafe-15w": ["magsafe", "wireless charg", "charger"],
  "apple-airpods-pro-2-usb-c": ["airpods"],
  "xiaomi-redmi-buds-4-pro": ["earbuds", "buds", "earphone"],
  "boxa-portabila-jbl-go-4": ["jbl", "speaker"],
  "apple-watch-se-2-44mm": ["apple watch"],
  "galaxy-watch-6-refurbished": ["galaxy watch", "smartwatch", "samsung"],
  "curea-silicon-apple-watch-44-45mm": ["watch band", "watch strap", "apple watch", "strap"],
};

// Reject photos whose titles smell like events, people or wildlife.
const REJECT = ["conference", "meeting", "party", "bird", "club", "people", "team", "event", "festival", "wedding", "protest"];

interface OvResult {
  id: string;
  title?: string;
  url: string;
  width?: number;
  height?: number;
  license: string;
  license_version?: string;
  creator?: string;
  foreign_landing_url?: string;
  filetype?: string;
}

const IMG_DIR = path.join(process.cwd(), "public", "images", "products");
const usedIds = new Set<string>();
const credits: string[] = [];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function searchOpenverse(query: string): Promise<OvResult[]> {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license_type=commercial&per_page=20&filter_dead=true`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": "gsm-shop-bistrita-setup/1.0" },
    });
    if (res.status === 429) {
      console.log(`  rate-limited, waiting 30s…`);
      await sleep(30_000);
      continue;
    }
    if (!res.ok) throw new Error(`Openverse ${res.status}`);
    const json = (await res.json()) as { results: OvResult[] };
    return json.results ?? [];
  }
  return [];
}

function isUsable(r: OvResult, slug: string): boolean {
  if (usedIds.has(r.id)) return false;
  if (!r.url) return false;
  const title = (r.title ?? "").toLowerCase();
  const req = REQUIRED[slug];
  if (req && !req.some((t) => title.includes(t))) return false;
  if (REJECT.some((t) => title.includes(t))) return false;
  const ext = r.url.split(".").pop()?.toLowerCase() ?? "";
  if (!["jpg", "jpeg", "png"].includes(ext)) return false;
  const w = r.width ?? 0;
  const h = r.height ?? 0;
  if (w < 700 || h < 500) return false;
  const ratio = w / h;
  if (ratio < 0.5 || ratio > 2.2) return false;
  return true;
}

async function download(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "gsm-shop-bistrita-setup/1.0 (contact: local dev)" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function main() {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const products = await db.product.findMany({ orderBy: { createdAt: "asc" } });
  let ok = 0;
  const misses: string[] = [];

  for (const product of products) {
    const queries = QUERIES[product.slug];
    if (!queries) {
      misses.push(`${product.slug} (no query configured)`);
      continue;
    }
    console.log(`→ ${product.slug}`);
    let done = false;

    for (const query of queries) {
      if (done) break;
      let results: OvResult[] = [];
      try {
        results = await searchOpenverse(query);
      } catch (err) {
        console.log(`  search failed: ${String(err)}`);
        continue;
      }
      await sleep(1500); // stay well under anonymous rate limits

      for (const r of results.filter((r) => isUsable(r, product.slug))) {
        const raw = await download(r.url);
        if (!raw || raw.length < 20_000) continue;
        try {
          const out = path.join(IMG_DIR, `${product.slug}.webp`);
          await sharp(raw)
            .rotate() // respect EXIF orientation
            .resize(1200, 1200, { fit: "cover", position: "attention" })
            .webp({ quality: 80 })
            .toFile(out);
          await db.productImage.updateMany({
            where: { productId: product.id },
            data: { url: `/images/products/${product.slug}.webp`, alt: product.title },
          });
          usedIds.add(r.id);
          credits.push(
            `- **${product.title}** — "${r.title ?? "untitled"}" by ${r.creator ?? "unknown"}, ` +
              `license ${r.license.toUpperCase()}${r.license_version ? ` ${r.license_version}` : ""}, ` +
              `source: ${r.foreign_landing_url ?? r.url}`,
          );
          console.log(`  ✓ ${r.title?.slice(0, 50) ?? r.id} [${r.license}]`);
          ok++;
          done = true;
          break;
        } catch {
          continue; // corrupt image — try the next result
        }
      }
    }
    if (!done) misses.push(product.slug);
  }

  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "docs", "photo-credits.md"),
    `# Product photo credits\n\nImages sourced via Openverse (commercial-use licenses; CC-BY attribution preserved below).\nReplace with the shop's own photos at launch.\n\n${credits.join("\n")}\n`,
  );

  console.log(`\nDone: ${ok}/${products.length} photos.`);
  if (misses.length) console.log("No photo found for:", misses.join(", "));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
