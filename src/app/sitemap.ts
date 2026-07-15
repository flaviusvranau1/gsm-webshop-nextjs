import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { db } from "@/lib/db";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    db.product.findMany({ where: { status: "ACTIV" }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ select: { slug: true } }),
  ]);

  const staticPages = ["", "/servicii", "/despre-noi", "/faq", "/contact", "/termeni", "/retur"].map(
    (p) => ({ url: `${site.url}${p}`, changeFrequency: "monthly" as const }),
  );

  return [
    ...staticPages,
    ...categories.map((c) => ({
      url: `${site.url}/c/${c.slug}`,
      changeFrequency: "weekly" as const,
    })),
    ...products.map((p) => ({
      url: `${site.url}/p/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
    })),
  ];
}
