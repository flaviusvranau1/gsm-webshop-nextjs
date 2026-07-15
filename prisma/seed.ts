/**
 * Demo catalog seed — realistic Romanian-market products so the client demo
 * feels real. Idempotent: wipes catalog tables and re-creates everything.
 * Run: npm run db:seed
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const db = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" }),
});

// ── placeholder images ──────────────────────────────────────────────
const IMG_DIR = path.join(process.cwd(), "public", "images", "products");

/**
 * Prefer the REAL photo (fetched by scripts/fetch-photos.ts) when it exists
 * on disk — reseeding must never downgrade products back to placeholders.
 */
function productImage(slug: string, label: string, sub: string): string {
  if (fs.existsSync(path.join(IMG_DIR, `${slug}.webp`))) {
    return `/images/products/${slug}.webp`;
  }
  return placeholderSvg(slug, label, sub);
}

function placeholderSvg(slug: string, label: string, sub: string): string {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#131316"/><stop offset="1" stop-color="#0a0a0b"/>
  </linearGradient></defs>
  <rect width="1200" height="1200" fill="url(#g)"/>
  <rect x="40" y="40" width="1120" height="1120" fill="none" stroke="#2a2a2e" stroke-width="2" rx="24"/>
  <text x="600" y="560" text-anchor="middle" font-family="Arial, sans-serif" font-size="64" font-weight="700" fill="#fafaf8">${label}</text>
  <text x="600" y="650" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" fill="#ccff00">${sub}</text>
  <text x="600" y="1120" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" fill="#55555c">imagine demonstrativă</text>
</svg>`;
  fs.writeFileSync(path.join(IMG_DIR, `${slug}.svg`), svg);
  return `/images/products/${slug}.svg`;
}

// ── helpers ─────────────────────────────────────────────────────────
let imeiCounter = BigInt("350000000000001");
function nextImei(): string {
  const v = imeiCounter;
  imeiCounter = imeiCounter + BigInt(1);
  return String(v);
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/ă/g, "a").replace(/â/g, "a").replace(/î/g, "i").replace(/ș/g, "s").replace(/ț/g, "t")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

async function main() {
  console.log("Seeding catalog…");

  // wipe (children first)
  await db.priceHistory.deleteMany();
  await db.stockUnit.deleteMany();
  await db.accessoryCompatibility.deleteMany();
  await db.productImage.deleteMany();
  await db.variant.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.deviceModel.deleteMany();

  // ── device models (the nomenclature backbone) ────────────────────
  const modelDefs: Array<[string, string]> = [
    ["Apple", "iPhone 13"],
    ["Apple", "iPhone 14"],
    ["Apple", "iPhone 15"],
    ["Apple", "iPhone 15 Pro"],
    ["Apple", "iPhone 16"],
    ["Samsung", "Galaxy S23"],
    ["Samsung", "Galaxy S24"],
    ["Samsung", "Galaxy A55"],
    ["Xiaomi", "Redmi Note 13 Pro"],
    ["Google", "Pixel 8"],
  ];
  const dm: Record<string, string> = {};
  for (const [brand, name] of modelDefs) {
    const m = await db.deviceModel.create({
      data: { brand, name, slug: slugify(`${brand} ${name}`) },
    });
    dm[name] = m.id;
  }

  // ── categories ────────────────────────────────────────────────────
  const telefoane = await db.category.create({
    data: { name: "Telefoane", slug: "telefoane", sortOrder: 1 },
  });
  const catApple = await db.category.create({
    data: { name: "Apple", slug: "telefoane-apple", parentId: telefoane.id, sortOrder: 1 },
  });
  const catSamsung = await db.category.create({
    data: { name: "Samsung", slug: "telefoane-samsung", parentId: telefoane.id, sortOrder: 2 },
  });
  const catAlte = await db.category.create({
    data: { name: "Alte mărci", slug: "telefoane-alte-marci", parentId: telefoane.id, sortOrder: 3 },
  });
  const huse = await db.category.create({
    data: { name: "Huse & Folii", slug: "huse-folii", sortOrder: 2 },
  });
  const incarcatoare = await db.category.create({
    data: { name: "Încărcătoare & Cabluri", slug: "incarcatoare-cabluri", sortOrder: 3 },
  });
  const audio = await db.category.create({
    data: { name: "Căști & Audio", slug: "casti-audio", sortOrder: 4 },
  });
  const wearables = await db.category.create({
    data: { name: "Smartwatch", slug: "smartwatch", sortOrder: 5 },
  });

  // ── phones ────────────────────────────────────────────────────────
  interface PhoneVariant {
    storageGb: number;
    color: string;
    condition: "NOU" | "SWAP" | "SH" | "REFURBISHED";
    grade?: "A_PLUS" | "A" | "B" | "C";
    batteryPct?: number;
    priceBani: number;
    compareAtBani?: number;
    units: number; // how many physical pieces (IMEIs)
  }
  interface PhoneDef {
    title: string;
    brand: string;
    model: string;
    category: string;
    warrantyMonths: number;
    description: string;
    variants: PhoneVariant[];
  }

  const phones: PhoneDef[] = [
    {
      title: "iPhone 15",
      brand: "Apple",
      model: "iPhone 15",
      category: catApple.id,
      warrantyMonths: 24,
      description:
        "iPhone 15 sigilat, liber de rețea, garanție 24 de luni. Dynamic Island, cameră de 48 MP, USB-C. Cutie completă cu cablu USB-C.",
      variants: [
        { storageGb: 128, color: "Negru", condition: "NOU", priceBani: 384900, units: 2 },
        { storageGb: 128, color: "Albastru", condition: "NOU", priceBani: 384900, units: 1 },
        { storageGb: 256, color: "Negru", condition: "NOU", priceBani: 434900, units: 1 },
      ],
    },
    {
      title: "iPhone 15 Pro",
      brand: "Apple",
      model: "iPhone 15 Pro",
      category: catApple.id,
      warrantyMonths: 24,
      description:
        "iPhone 15 Pro sigilat, titan, cip A17 Pro, buton de acțiune. Liber de rețea, garanție 24 de luni.",
      variants: [
        {
          storageGb: 128, color: "Titan natural", condition: "NOU",
          priceBani: 519900, compareAtBani: 549900, units: 2,
        },
        { storageGb: 256, color: "Titan albastru", condition: "NOU", priceBani: 569900, units: 1 },
      ],
    },
    {
      title: "iPhone 14 Refurbished",
      brand: "Apple",
      model: "iPhone 14",
      category: catApple.id,
      warrantyMonths: 12,
      description:
        "iPhone 14 refurbished, verificat în 30 de puncte, baterie minim 90%. Garanție 12 luni. Fiecare bucată este fotografiată și are gradul estetic afișat.",
      variants: [
        {
          storageGb: 128, color: "Midnight", condition: "REFURBISHED", grade: "A_PLUS",
          batteryPct: 96, priceBani: 249900, units: 1,
        },
        {
          storageGb: 128, color: "Starlight", condition: "REFURBISHED", grade: "A",
          batteryPct: 92, priceBani: 234900, units: 1,
        },
      ],
    },
    {
      title: "iPhone 13 Refurbished",
      brand: "Apple",
      model: "iPhone 13",
      category: catApple.id,
      warrantyMonths: 12,
      description:
        "iPhone 13 refurbished, testat complet, liber de rețea. Garanție 12 luni, baterie minim 85%.",
      variants: [
        {
          storageGb: 128, color: "Negru", condition: "REFURBISHED", grade: "A",
          batteryPct: 91, priceBani: 189900, units: 1,
        },
        {
          storageGb: 128, color: "Alb", condition: "REFURBISHED", grade: "B",
          batteryPct: 87, priceBani: 169900, units: 1,
        },
      ],
    },
    {
      title: "Samsung Galaxy S24",
      brand: "Samsung",
      model: "Galaxy S24",
      category: catSamsung.id,
      warrantyMonths: 24,
      description:
        "Galaxy S24 sigilat, Galaxy AI, ecran Dynamic AMOLED 2X de 6,2\". Liber de rețea, garanție 24 de luni.",
      variants: [
        { storageGb: 128, color: "Onyx Black", condition: "NOU", priceBani: 359900, units: 2 },
        { storageGb: 256, color: "Cobalt Violet", condition: "NOU", priceBani: 399900, units: 1 },
      ],
    },
    {
      title: "Samsung Galaxy S23 Swap",
      brand: "Samsung",
      model: "Galaxy S23",
      category: catSamsung.id,
      warrantyMonths: 12,
      description:
        "Galaxy S23 swap: nou, nepornit, fără accesorii (doar cheiță SIM). Garanție 12 luni.",
      variants: [
        { storageGb: 128, color: "Cream", condition: "SWAP", priceBani: 229900, units: 1 },
      ],
    },
    {
      title: "Samsung Galaxy A55",
      brand: "Samsung",
      model: "Galaxy A55",
      category: catSamsung.id,
      warrantyMonths: 24,
      description:
        "Galaxy A55 5G sigilat — cel mai vândut mid-range Samsung. Garanție 24 de luni.",
      variants: [
        {
          storageGb: 128, color: "Awesome Iceblue", condition: "NOU",
          priceBani: 149900, compareAtBani: 169900, units: 3,
        },
      ],
    },
    {
      title: "Xiaomi Redmi Note 13 Pro",
      brand: "Xiaomi",
      model: "Redmi Note 13 Pro",
      category: catAlte.id,
      warrantyMonths: 24,
      description:
        "Redmi Note 13 Pro sigilat, cameră 200 MP, încărcare 67W. Garanție 24 de luni.",
      variants: [
        { storageGb: 256, color: "Midnight Black", condition: "NOU", priceBani: 129900, units: 2 },
      ],
    },
    {
      title: "Google Pixel 8 Second-Hand",
      brand: "Google",
      model: "Pixel 8",
      category: catAlte.id,
      warrantyMonths: 12,
      description:
        "Pixel 8 second-hand, grad A, baterie 89%. Verificat complet, liber de rețea. Garanție 12 luni în magazin.",
      variants: [
        {
          storageGb: 128, color: "Obsidian", condition: "SH", grade: "A",
          batteryPct: 89, priceBani: 199900, units: 1,
        },
      ],
    },
  ];

  for (const p of phones) {
    const slug = slugify(p.title);
    const img = productImage(slug, p.title, p.brand);
    const product = await db.product.create({
      data: {
        title: p.title,
        slug,
        description: p.description,
        brand: p.brand,
        status: "ACTIV",
        warrantyMonths: p.warrantyMonths,
        isPhone: true,
        categoryId: p.category,
        deviceModelId: dm[p.model],
        images: { create: [{ url: img, alt: p.title, sortOrder: 0 }] },
      },
    });
    for (const v of p.variants) {
      const skuParts = [slug, v.storageGb, slugify(v.color), v.condition, v.grade ?? ""]
        .filter(Boolean)
        .join("-")
        .toUpperCase();
      const variant = await db.variant.create({
        data: {
          productId: product.id,
          sku: skuParts,
          priceBani: v.priceBani,
          compareAtBani: v.compareAtBani ?? null,
          stock: v.units,
          storageGb: v.storageGb,
          color: v.color,
          condition: v.condition,
          grade: v.grade ?? null,
          batteryPct: v.batteryPct ?? null,
          priceHistory: { create: [{ priceBani: v.compareAtBani ?? v.priceBani }] },
        },
      });
      for (let i = 0; i < v.units; i++) {
        await db.stockUnit.create({
          data: {
            variantId: variant.id,
            imei: nextImei(),
            batteryPct: v.batteryPct ?? null,
          },
        });
      }
    }
  }

  // ── accessories ───────────────────────────────────────────────────
  interface AccessoryDef {
    title: string;
    brand: string;
    category: string;
    priceBani: number;
    compareAtBani?: number;
    stock: number;
    description: string;
    compatible?: string[]; // device model names
    colors?: string[];
    warrantyMonths?: number;
  }

  const accessories: AccessoryDef[] = [
    // huse & folii
    {
      title: "Husă silicon iPhone 15",
      brand: "Spigen", category: huse.id, priceBani: 7900, stock: 12,
      description: "Husă din silicon moale cu interior microfibră, protecție cameră ridicată.",
      compatible: ["iPhone 15"], colors: ["Negru", "Albastru", "Roz", "Verde"],
    },
    {
      title: "Husă MagSafe transparentă iPhone 15 / 15 Pro",
      brand: "ESR", category: huse.id, priceBani: 12900, stock: 8,
      description: "Husă transparentă cu inel MagSafe, anti-îngălbenire, margini întărite.",
      compatible: ["iPhone 15", "iPhone 15 Pro"],
    },
    {
      title: "Husă piele iPhone 15 Pro",
      brand: "Nomad", category: huse.id, priceBani: 19900, compareAtBani: 24900, stock: 3,
      description: "Husă din piele naturală Horween, patină în timp, compatibilă MagSafe.",
      compatible: ["iPhone 15 Pro"],
    },
    {
      title: "Folie sticlă securizată iPhone 15 / 15 Pro",
      brand: "Hofi", category: huse.id, priceBani: 4900, stock: 25,
      description: "Sticlă 9H full-glue cu montaj ușor prin cadru de aliniere. Montaj gratuit în magazin.",
      compatible: ["iPhone 15", "iPhone 15 Pro"],
    },
    {
      title: "Folie sticlă iPhone 13 / 14",
      brand: "Hofi", category: huse.id, priceBani: 3900, stock: 18,
      description: "Sticlă securizată 9H, margini 2.5D, kit de curățare inclus.",
      compatible: ["iPhone 13", "iPhone 14"],
    },
    {
      title: "Husă silicon Galaxy S24",
      brand: "Samsung", category: huse.id, priceBani: 6900, stock: 10,
      description: "Husă originală Samsung din silicon cu finisaj soft-touch.",
      compatible: ["Galaxy S24"],
    },
    {
      title: "Folie sticlă Galaxy S24",
      brand: "Mocolo", category: huse.id, priceBani: 4500, stock: 14,
      description: "Sticlă securizată case-friendly, decupaj precis pentru cameră.",
      compatible: ["Galaxy S24"],
    },
    {
      title: "Husă carbon Redmi Note 13 Pro",
      brand: "Tech-Protect", category: huse.id, priceBani: 4900, stock: 9,
      description: "Husă TPU cu textură carbon, colțuri cu perne de aer.",
      compatible: ["Redmi Note 13 Pro"],
    },
    {
      title: "Husă book Galaxy A55",
      brand: "Dux Ducis", category: huse.id, priceBani: 5900, stock: 7,
      description: "Husă tip carte cu închidere magnetică și suport de card.",
      compatible: ["Galaxy A55"],
    },
    {
      title: "Folie hidrogel Pixel 8",
      brand: "Ringke", category: huse.id, priceBani: 5500, stock: 6,
      description: "Folie hidrogel autoregenerantă, acoperire completă a ecranului curbat.",
      compatible: ["Pixel 8"],
    },
    // încărcătoare & cabluri
    {
      title: "Încărcător USB-C 20W",
      brand: "Anker", category: incarcatoare.id, priceBani: 6900, stock: 20,
      description: "Încărcător compact 20W PowerIQ 3.0, încărcare rapidă pentru iPhone și Android.",
    },
    {
      title: "Încărcător GaN 65W dual USB-C",
      brand: "Baseus", category: incarcatoare.id, priceBani: 14900, stock: 8,
      description: "Încărcător GaN cu două porturi USB-C, încarcă telefon + laptop simultan.",
    },
    {
      title: "Cablu USB-C → Lightning 1m",
      brand: "Anker", category: incarcatoare.id, priceBani: 4900, stock: 30,
      description: "Cablu certificat MFi cu înveliș din nylon împletit, garanție 24 de luni.",
    },
    {
      title: "Cablu USB-C → USB-C 60W, 2m",
      brand: "Ugreen", category: incarcatoare.id, priceBani: 3900, stock: 22,
      description: "Cablu de date și încărcare 60W, 2 metri, nylon împletit.",
    },
    {
      title: "Powerbank 10.000 mAh 22,5W",
      brand: "Xiaomi", category: incarcatoare.id, priceBani: 9900, compareAtBani: 11900, stock: 11,
      description: "Baterie externă subțire cu încărcare rapidă bidirecțională USB-C.",
    },
    {
      title: "Încărcător wireless MagSafe 15W",
      brand: "Apple", category: incarcatoare.id, priceBani: 16900, stock: 5,
      description: "Încărcător original Apple MagSafe, aliniere magnetică perfectă, 15W.",
    },
    // audio
    {
      title: "Apple AirPods Pro 2 (USB-C)",
      brand: "Apple", category: audio.id, priceBani: 129900, stock: 4,
      description: "AirPods Pro 2 sigilate, anulare activă a zgomotului, carcasă MagSafe USB-C. Garanție 24 de luni.",
    },
    {
      title: "Xiaomi Redmi Buds 4 Pro",
      brand: "Xiaomi", category: audio.id, priceBani: 19900, stock: 9,
      description: "Căști TWS cu ANC 43 dB, autonomie 36h cu carcasă.",
    },
    {
      title: "Boxă portabilă JBL Go 4",
      brand: "JBL", category: audio.id, priceBani: 16900, stock: 6,
      description: "Boxă Bluetooth compactă, IP67, 7 ore autonomie.",
    },
    // smartwatch
    {
      title: "Apple Watch SE 2 (44mm)",
      brand: "Apple", category: wearables.id, priceBani: 119900, stock: 3,
      description: "Apple Watch SE gen. 2, GPS, 44 mm, sigilat. Garanție 24 de luni.",
    },
    {
      title: "Galaxy Watch 6 Refurbished",
      brand: "Samsung", category: wearables.id, priceBani: 79900, stock: 1,
      description: "Galaxy Watch 6 44 mm refurbished grad A, baterie excelentă. Garanție 12 luni.",
      warrantyMonths: 12,
    },
    {
      title: "Curea silicon Apple Watch 44/45mm",
      brand: "Spigen", category: wearables.id, priceBani: 4900, stock: 15,
      description: "Curea sport din silicon, mărimi S/M și M/L incluse.",
    },
  ];

  for (const a of accessories) {
    const slug = slugify(a.title);
    const img = productImage(slug, a.title, a.brand);
    const colors = a.colors ?? [null];
    await db.product.create({
      data: {
        title: a.title,
        slug,
        description: a.description,
        brand: a.brand,
        status: "ACTIV",
        warrantyMonths: a.warrantyMonths ?? 24,
        isPhone: false,
        categoryId: a.category,
        images: { create: [{ url: img, alt: a.title, sortOrder: 0 }] },
        variants: {
          create: colors.map((color, i) => ({
            sku: `${slug}${color ? `-${slugify(color)}` : ""}`.toUpperCase(),
            priceBani: a.priceBani,
            compareAtBani: a.compareAtBani ?? null,
            stock: Math.max(1, Math.floor(a.stock / colors.length) - (i === 0 ? 0 : 0)),
            color,
            condition: "NOU",
            priceHistory: { create: [{ priceBani: a.compareAtBani ?? a.priceBani }] },
          })),
        },
        compatibleWith: a.compatible
          ? {
              create: a.compatible.map((name) => ({ deviceModelId: dm[name] })),
            }
          : undefined,
      },
    });
  }

  // ── demo admin (owner) ────────────────────────────────────────────
  const bcrypt = await import("bcryptjs");
  await db.user.upsert({
    where: { email: "admin@nexusgsm.example" },
    create: {
      email: "admin@nexusgsm.example",
      passwordHash: bcrypt.hashSync("admin-demo-123", 10),
      firstName: "Patron",
      lastName: "Demo",
      role: "OWNER",
    },
    update: { role: "OWNER" },
  });

  const counts = {
    deviceModels: await db.deviceModel.count(),
    categories: await db.category.count(),
    products: await db.product.count(),
    variants: await db.variant.count(),
    stockUnits: await db.stockUnit.count(),
    compatibilities: await db.accessoryCompatibility.count(),
  };
  console.log("Seeded:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
