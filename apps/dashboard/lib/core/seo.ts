import { INDUSTRIES } from "../industry-copy";

// Public pages a search engine may read. Everything behind sign-in stays out.
export const PUBLIC_PATHS = ["/", "/ar", ...INDUSTRIES.flatMap((s) => [`/for/${s}`, `/ar/for/${s}`]), "/legal/privacy", "/legal/terms"];

export const PRIVATE_PREFIXES = ["/dashboard", "/admin", "/api", "/auth", "/onboarding", "/login", "/signup"];

const base = (siteUrl: string) => siteUrl.replace(/\/$/, "");

// The other-language twin of a page, when it has one.
export function twinOf(path: string): { en: string; ar: string } | null {
  if (path === "/" || path === "/ar") return { en: "/", ar: "/ar" };
  const m = /^(\/ar)?\/for\/([a-z]+)$/.exec(path);
  return m ? { en: `/for/${m[2]}`, ar: `/ar/for/${m[2]}` } : null;
}

export function sitemapEntries(siteUrl: string) {
  const root = base(siteUrl);
  return PUBLIC_PATHS.map((path) => {
    const twin = twinOf(path);
    const url = path === "/" ? root : `${root}${path}`;
    return {
      url,
      changeFrequency: "monthly" as const,
      priority: path === "/" || path === "/ar" ? 1 : path.startsWith("/legal") ? 0.3 : 0.7,
      ...(twin ? { alternates: { languages: { en: `${root}${twin.en === "/" ? "" : twin.en}`, ar: `${root}${twin.ar}` } } } : {}),
    };
  });
}

// Structured data for the landing page: who the business is and what it offers.
// No ratings, review counts or prices are made up here.
export function organizationJsonLd(siteUrl: string, locale: "en" | "ar") {
  const root = base(siteUrl);
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: "HAJIB.AI", url: root, logo: `${root}/icon.svg` },
      {
        "@type": "SoftwareApplication",
        name: locale === "ar" ? "حاجب" : "HAJIB.AI",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: locale,
        url: locale === "ar" ? `${root}/ar` : root,
        description:
          locale === "ar"
            ? "موظف استقبال صوتي يرد على مكالماتك، ويفهم ما يحتاجه المتصل، ثم يجيبه أو يأخذ رسالة لفريقك."
            : "A voice receptionist that answers your calls, understands what people need, and gives them an answer or takes a message for your team.",
      },
    ],
  };
}

// JSON inside a script tag must not be able to close the tag.
export const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
