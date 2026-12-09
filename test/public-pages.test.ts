import { describe, expect, it } from "vitest";
import { forwardingCodes } from "../apps/dashboard/lib/core/forwarding.js";
import { organizationJsonLd, PRIVATE_PREFIXES, PUBLIC_PATHS, safeJson, sitemapEntries, twinOf } from "../apps/dashboard/lib/core/seo.js";
import { INDUSTRIES, INDUSTRY_CHROME, INDUSTRY_COPY, isIndustry } from "../apps/dashboard/lib/industry-copy.js";

const allText = (v: unknown): string[] =>
  typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(allText) : v && typeof v === "object" ? Object.values(v).flatMap(allText) : [];

describe("industry pages", () => {
  it("has every industry in both languages with the same shape", () => {
    for (const slug of INDUSTRIES) {
      const en = INDUSTRY_COPY.en[slug];
      const ar = INDUSTRY_COPY.ar[slug];
      expect(en && ar).toBeTruthy();
      expect(ar.asks.length).toBe(en.asks.length);
      expect(ar.does.length).toBe(en.does.length);
      expect(ar.care.length).toBe(en.care.length);
    }
  });

  it("uses no em dashes and makes up no numbers", () => {
    const text = allText([INDUSTRY_COPY, INDUSTRY_CHROME]);
    for (const line of text) {
      expect(line).not.toMatch(/\u2014/);
      expect(line).not.toMatch(/\d+\s*%|\$\s*\d/);
    }
  });

  it("knows its own slugs", () => {
    expect(isIndustry("clinic")).toBe(true);
    expect(isIndustry("bank")).toBe(false);
    expect(isIndustry("constructor")).toBe(false);
  });
});

describe("sitemap and robots", () => {
  it("lists every public page and no private ones", () => {
    for (const slug of INDUSTRIES) {
      expect(PUBLIC_PATHS).toContain(`/for/${slug}`);
      expect(PUBLIC_PATHS).toContain(`/ar/for/${slug}`);
    }
    expect(PUBLIC_PATHS).toEqual(expect.arrayContaining(["/", "/ar", "/legal/privacy", "/legal/terms"]));
    for (const path of PUBLIC_PATHS) for (const p of PRIVATE_PREFIXES) expect(path.startsWith(p)).toBe(false);
  });

  it("builds absolute urls with language twins", () => {
    const entries = sitemapEntries("https://hajib.ai/");
    expect(entries[0]!.url).toBe("https://hajib.ai");
    const clinic = entries.find((e) => e.url === "https://hajib.ai/ar/for/clinic")!;
    expect(clinic.alternates?.languages).toEqual({ en: "https://hajib.ai/for/clinic", ar: "https://hajib.ai/ar/for/clinic" });
    expect(entries.find((e) => e.url.endsWith("/legal/terms"))!.alternates).toBeUndefined();
    expect(twinOf("/dashboard")).toBeNull();
  });

  it("keeps structured data honest and safe inside a script tag", () => {
    const json = organizationJsonLd("https://hajib.ai", "en");
    const text = JSON.stringify(json);
    expect(text).not.toMatch(/aggregateRating|ratingValue|reviewCount|"price"/);
    expect(safeJson({ a: "</script><x>" })).not.toContain("</script>");
  });
});

describe("call forwarding codes", () => {
  it("fills in the receptionist number without the country code", () => {
    const [gsm, cdma] = forwardingCodes("+13175550100");
    expect(gsm!.codes.find((c) => c.kind === "noAnswer")!.dial).toBe("**61*3175550100#");
    expect(gsm!.codes.find((c) => c.kind === "off")!.dial).toBe("##21#");
    expect(cdma!.codes.find((c) => c.kind === "all")!.dial).toBe("*723175550100");
    expect(cdma!.codes.find((c) => c.kind === "off")!.dial).toBe("*73");
  });
});
