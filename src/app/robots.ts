import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/cont", "/checkout", "/cos", "/comanda", "/factura"],
    },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
