import type { MetadataRoute } from "next";
import { PRIVATE_PREFIXES } from "@/lib/core/seo";
import { config } from "@/lib/server/env";

export default function robots(): MetadataRoute.Robots {
  const site = config().siteUrl;
  return { rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE_PREFIXES }], sitemap: `${site}/sitemap.xml` };
}
