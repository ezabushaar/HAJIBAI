import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/lib/core/seo";
import { config } from "@/lib/server/env";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(config().siteUrl);
}
