import { cache } from "react";
import { db } from "@/lib/db";
import { omnibusReferencePrice } from "@/lib/domain/money";
import { sanitizeSearchQuery } from "@/lib/domain/filters";

/**
 * Catalog read-side. Server-only (imported by RSC pages).
 * Availability rule: phones count IN_STOC stock units (serialized stock);
 * accessories use Variant.stock.
 */

/** cache(): the Navbar asks on every page; dedupe within the request. */
export const getNavCategories = cache(async () => {
  return db.category.findMany({
    where: { parentId: null },
    orderBy: { sortOrder: "asc" },
    include: { children: { orderBy: { sortOrder: "asc" } } },
  });
});

export interface CatalogFilters {
  brand?: string;
  condition?: string;
  minBani?: number;
  maxBani?: number;
  deviceModelSlug?: string; // accessory compatibility filter
}

export async function getCategoryWithProducts(slug: string, filters: CatalogFilters) {
  const category = await db.category.findUnique({
    where: { slug },
    include: { children: { orderBy: { sortOrder: "asc" } }, parent: true },
  });
  if (!category) return null;

  const categoryIds = [category.id, ...category.children.map((c) => c.id)];

  const products = await db.product.findMany({
    where: {
      status: "ACTIV",
      categoryId: { in: categoryIds },
      ...(filters.brand ? { brand: filters.brand } : {}),
      ...(filters.condition ? { variants: { some: { condition: filters.condition } } } : {}),
      ...(filters.deviceModelSlug
        ? { compatibleWith: { some: { deviceModel: { slug: filters.deviceModelSlug } } } }
        : {}),
    },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: {
        include: { stockUnits: { where: { status: "IN_STOC" }, select: { id: true } } },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const cards = products
    .map((p) => toCard(p))
    .filter((c) => {
      if (filters.minBani != null && c.priceBani < filters.minBani) return false;
      if (filters.maxBani != null && c.priceBani > filters.maxBani) return false;
      return true;
    });

  const brands = [...new Set(products.map((p) => p.brand))].sort();

  return { category, cards, brands };
}

type ProductWithRels = Awaited<ReturnType<typeof findProductRaw>> & object;

function findProductRaw(id: string) {
  return db.product.findUnique({
    where: { id },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: {
        include: { stockUnits: { where: { status: "IN_STOC" }, select: { id: true } } },
      },
    },
  });
}

export interface ProductCardData {
  id: string;
  slug: string;
  title: string;
  brand: string;
  imageUrl: string | null;
  imageAlt: string;
  priceBani: number; // cheapest available variant
  compareAtBani: number | null;
  condition: string;
  grade: string | null;
  warrantyMonths: number;
  availableStock: number;
  isPhone: boolean;
}

function variantAvailability(v: {
  stock: number;
  stockUnits: { id: string }[];
}, isPhone: boolean): number {
  return isPhone ? v.stockUnits.length : v.stock;
}

function toCard(p: NonNullable<ProductWithRels>): ProductCardData {
  const inStock = p.variants.filter((v) => variantAvailability(v, p.isPhone) > 0);
  const pool = inStock.length > 0 ? inStock : p.variants;
  const cheapest = [...pool].sort((a, b) => a.priceBani - b.priceBani)[0];
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    brand: p.brand,
    imageUrl: p.images[0]?.url ?? null,
    imageAlt: p.images[0]?.alt ?? p.title,
    priceBani: cheapest?.priceBani ?? 0,
    compareAtBani: cheapest?.compareAtBani ?? null,
    condition: cheapest?.condition ?? "NOU",
    grade: cheapest?.grade ?? null,
    warrantyMonths: p.warrantyMonths,
    availableStock: p.variants.reduce((s, v) => s + variantAvailability(v, p.isPhone), 0),
    isPhone: p.isPhone,
  };
}

export async function getFeaturedProducts(limit = 8): Promise<ProductCardData[]> {
  const products = await db.product.findMany({
    where: { status: "ACTIV" },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: {
        include: { stockUnits: { where: { status: "IN_STOC" }, select: { id: true } } },
      },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  return products.map((p) => toCard(p));
}

export async function getProductDetail(slug: string) {
  const product = await db.product.findUnique({
    where: { slug },
    include: {
      category: { include: { parent: true } },
      deviceModel: true,
      images: { orderBy: { sortOrder: "asc" } },
      variants: {
        include: {
          stockUnits: { where: { status: "IN_STOC" }, select: { id: true } },
          priceHistory: { orderBy: { from: "desc" }, take: 20 },
        },
        orderBy: { priceBani: "asc" },
      },
      compatibleWith: { include: { deviceModel: true } },
    },
  });
  if (!product || product.status !== "ACTIV") return null;

  const now = new Date();
  const variants = product.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    priceBani: v.priceBani,
    compareAtBani: v.compareAtBani,
    omnibusBani: v.compareAtBani
      ? omnibusReferencePrice(
          v.priceHistory.map((h) => ({ priceBani: h.priceBani, from: h.from })),
          now,
        )
      : null,
    storageGb: v.storageGb,
    color: v.color,
    condition: v.condition,
    grade: v.grade,
    batteryPct: v.batteryPct,
    available: variantAvailability(v, product.isPhone),
  }));

  // Accessories that fit this phone's model (cross-sell), or none.
  const compatibleAccessories = product.deviceModelId
    ? (
        await db.product.findMany({
          where: {
            status: "ACTIV",
            compatibleWith: { some: { deviceModelId: product.deviceModelId } },
          },
          include: {
            images: { orderBy: { sortOrder: "asc" }, take: 1 },
            variants: {
              include: { stockUnits: { where: { status: "IN_STOC" }, select: { id: true } } },
            },
          },
          take: 4,
        })
      ).map((p) => toCard(p))
    : [];

  return { product, variants, compatibleAccessories };
}

export async function getDeviceModels() {
  return db.deviceModel.findMany({ orderBy: [{ brand: "asc" }, { name: "asc" }] });
}

/** Site-wide product search: title, brand, description and SKU. */
export async function searchProducts(query: string, limit = 24): Promise<ProductCardData[]> {
  const q = sanitizeSearchQuery(query);
  if (q.length < 2) return [];
  const products = await db.product.findMany({
    where: {
      status: "ACTIV",
      OR: [
        { title: { contains: q } },
        { brand: { contains: q } },
        { description: { contains: q } },
        { variants: { some: { sku: { contains: q.toUpperCase() } } } },
        { deviceModel: { name: { contains: q } } },
      ],
    },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: {
        include: { stockUnits: { where: { status: "IN_STOC" }, select: { id: true } } },
      },
    },
    take: limit,
  });
  return products.map((p) => toCard(p));
}
