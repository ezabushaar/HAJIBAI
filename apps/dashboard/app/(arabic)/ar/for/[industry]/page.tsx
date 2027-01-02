import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IndustryLanding } from "@/components/site/industry";
import { INDUSTRY_PAGES } from "@/lib/site/industry-pages";
import { INDUSTRY_NAMES } from "@/lib/site/nav";
import { pageMeta } from "@/lib/seo";

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(INDUSTRY_PAGES).map((industry) => ({ industry }));
}

export async function generateMetadata({ params }: { params: Promise<{ industry: string }> }): Promise<Metadata> {
  const slug = (await params).industry;
  const p = INDUSTRY_PAGES[slug]?.ar;
  if (!p) return {};
  const name = INDUSTRY_NAMES.ar[slug];
  return pageMeta("ar", `/for/${slug}`, `موظف استقبال ذكي لـ${name}`, p.lead);
}

export default async function Page({ params }: { params: Promise<{ industry: string }> }) {
  const slug = (await params).industry;
  if (!INDUSTRY_PAGES[slug]) notFound();
  return <IndustryLanding slug={slug} locale="ar" />;
}
