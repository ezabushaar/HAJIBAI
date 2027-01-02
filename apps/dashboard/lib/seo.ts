import type { Metadata } from "next";
import { localePath, type Locale } from "@/lib/site/nav";

// The public address of the site, for canonical links, the sitemap and social cards.
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://hajib.ai").replace(/\/$/, "");

// Metadata for a public page that exists in English and Arabic: self canonical and hreflang pair.
export function pageMeta(locale: Locale, path: string, title: string, description: string, opts: { absoluteTitle?: boolean; enOnly?: boolean } = {}): Metadata {
  const en = localePath("en", path);
  const ar = localePath("ar", path);
  const self = locale === "en" ? en : ar;
  return {
    title: opts.absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: self, languages: opts.enOnly ? { en } : { en, ar, "x-default": en } },
    openGraph: { title, description, url: self, locale: locale === "ar" ? "ar" : "en_US", images: ["/share.jpg"] },
  };
}
