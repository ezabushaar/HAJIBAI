import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IndustryPage } from "@/components/industry-page";
import { INDUSTRIES, industry } from "@/lib/industries";

export const dynamicParams = false;
export function generateStaticParams() {
  return INDUSTRIES.map((i) => ({ industry: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ industry: string }> }): Promise<Metadata> {
  const ind = industry((await params).industry);
  if (!ind) return {};
  const c = ind.en;
  return {
    title: `AI receptionist for ${c.name.toLowerCase()}`,
    description: c.sub,
    alternates: { canonical: `/for/${ind.slug}`, languages: { en: `/for/${ind.slug}`, ar: `/ar/for/${ind.slug}` } },
    openGraph: { title: c.title, description: c.sub, url: `/for/${ind.slug}`, type: "website", locale: "en_US" },
  };
}

export default async function IndustryEnglish({ params }: { params: Promise<{ industry: string }> }) {
  const ind = industry((await params).industry);
  if (!ind) notFound();
  return <IndustryPage ind={ind} locale="en" />;
}
