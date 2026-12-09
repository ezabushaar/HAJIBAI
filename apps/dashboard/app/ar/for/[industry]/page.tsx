import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HtmlLang } from "@/components/html-lang";
import { IndustryPage } from "@/components/industry-page";
import { INDUSTRIES, industry } from "@/lib/industries";

export const dynamicParams = false;
export function generateStaticParams() {
  return INDUSTRIES.map((i) => ({ industry: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ industry: string }> }): Promise<Metadata> {
  const ind = industry((await params).industry);
  if (!ind) return {};
  const c = ind.ar;
  return {
    title: `موظف استقبال بالذكاء الاصطناعي لـ${c.name}`,
    description: c.sub,
    alternates: { canonical: `/ar/for/${ind.slug}`, languages: { en: `/for/${ind.slug}`, ar: `/ar/for/${ind.slug}` } },
    openGraph: { title: c.title, description: c.sub, url: `/ar/for/${ind.slug}`, type: "website", locale: "ar_SA" },
  };
}

export default async function IndustryArabic({ params }: { params: Promise<{ industry: string }> }) {
  const ind = industry((await params).industry);
  if (!ind) notFound();
  return (
    <>
      <HtmlLang lang="ar" dir="rtl" />
      <IndustryPage ind={ind} locale="ar" />
    </>
  );
}
