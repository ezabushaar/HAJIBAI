import type { MetadataRoute } from "next";
import { BLOG_POSTS } from "@/lib/blog-posts";
import { INDUSTRIES } from "@/lib/industries";
import { SITE } from "@/lib/seo";

// Public pages only. Sign-in, the dashboard and the API are left out on purpose. Pages that exist
// in both languages are listed as a pair with reciprocal alternates.
const PAIRS: Array<[string, number]> = [
  ["/", 1], ["/pricing", 0.9], ["/features", 0.8], ["/features/call-answering", 0.7], ["/features/call-routing", 0.7],
  ["/features/appointments", 0.7], ["/features/messages", 0.7], ["/features/knowledge", 0.7], ["/voices", 0.7],
  ["/integrations", 0.7], ["/integrations/mcp", 0.6], ["/industries", 0.8], ["/demo", 0.7], ["/about", 0.5], ["/contact", 0.5], ["/changelog", 0.4],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const ar = (en: string) => (en === "/" ? "/ar" : `/ar${en}`);
  const pair = (en: string, priority: number) => {
    const languages = { en: `${SITE}${en === "/" ? "" : en}`, ar: `${SITE}${ar(en)}` };
    return [
      { url: languages.en || SITE, lastModified: now, changeFrequency: "weekly" as const, priority, alternates: { languages } },
      { url: languages.ar, lastModified: now, changeFrequency: "weekly" as const, priority: Math.max(0.1, priority - 0.1), alternates: { languages } },
    ];
  };
  return [
    ...PAIRS.flatMap(([p, pr]) => pair(p, pr)),
    ...INDUSTRIES.flatMap((i) => pair(`/for/${i.slug}`, 0.8)),
    { url: `${SITE}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    ...BLOG_POSTS.map((p) => ({ url: `${SITE}/blog/${p.slug}`, lastModified: new Date(`${p.date}T12:00:00Z`), changeFrequency: "monthly" as const, priority: 0.6 })),
    { url: `${SITE}/docs/mcp`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE}/signup`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE}/legal/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/legal/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
