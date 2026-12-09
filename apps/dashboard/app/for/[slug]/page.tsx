import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IndustryPage, industryHref } from "@/components/industry-page";
import { INDUSTRIES, INDUSTRY_COPY, isIndustry } from "@/lib/industry-copy";

export const dynamicParams = false;
export const generateStaticParams = () => INDUSTRIES.map((slug) => ({ slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!isIndustry(slug)) return {};
  const t = INDUSTRY_COPY.en[slug];
  return {
    title: t.name,
    description: t.intro,
    alternates: { canonical: industryHref("en", slug), languages: { en: industryHref("en", slug), ar: industryHref("ar", slug) } },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isIndustry(slug)) notFound();
  return <IndustryPage locale="en" slug={slug} />;
}
