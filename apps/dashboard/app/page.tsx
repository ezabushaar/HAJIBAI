import type { Metadata } from "next";
import { Landing } from "@/components/landing";
import { organizationJsonLd, safeJson } from "@/lib/core/seo";
import { config } from "@/lib/server/env";
import { planPrice } from "@/lib/server/stripe";

// Rebuilt at most every ten minutes, so a price change in Stripe shows up without a deploy.
export const revalidate = 600;

export const metadata: Metadata = { alternates: { canonical: "/", languages: { en: "/", ar: "/ar" } } };

export default async function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(organizationJsonLd(config().siteUrl, "en")) }} />
      <Landing locale="en" price={await planPrice()} />
    </>
  );
}
