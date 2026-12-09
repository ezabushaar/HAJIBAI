import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { organizationJsonLd, safeJson } from "@/lib/core/seo";
import { config } from "@/lib/server/env";
import { planPrice } from "@/lib/server/stripe";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "حاجب، موظف استقبال صوتي لعملك",
  description: "حاجب موظف استقبال صوتي يرد على مكالماتك، ويفهم ما يحتاجه المتصل، ثم يجيبه أو يأخذ رسالة لفريقك.",
  alternates: { canonical: "/ar", languages: { en: "/", ar: "/ar" } },
};

export default async function HomeArabic() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(organizationJsonLd(config().siteUrl, "ar")) }} />
      <Landing locale="ar" price={await planPrice()} />
    </>
  );
}
