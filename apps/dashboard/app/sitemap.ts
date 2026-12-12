import type { MetadataRoute } from "next";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { INDUSTRIES } from "@/lib/industries";
import { SITE } from "@/lib/seo";

// Public pages only. Sign-in, the dashboard and the API are left out on purpose.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pair = (en: string, ar: string, priority: number) => [
    { url: `${SITE}${en}`, lastModified: now, changeFrequency: "weekly" as const, priority, alternates: { languages: { en: `${SITE}${en}`, ar: `${SITE}${ar}` } } },
    { url: `${SITE}${ar}`, lastModified: now, changeFrequency: "weekly" as const, priority: priority - 0.1, alternates: { languages: { en: `${SITE}${en}`, ar: `${SITE}${ar}` } } },
  ];
  return [
    ...pair("/", "/ar", 1),
    ...INDUSTRIES.flatMap((i) => pair(`/for/${i.slug}`, `/ar/for/${i.slug}`, 0.8)),
    { url: `${SITE}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    ...BLOG_POSTS.map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: new Date(`${p.date}T12:00:00Z`), changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${SITE}/signup`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE}/legal/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/legal/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
