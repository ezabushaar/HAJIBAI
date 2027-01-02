import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TryPage } from "@/components/try-page";
import { INDUSTRIES, industry } from "@/lib/industries";

export const dynamicParams = false;
export function generateStaticParams() {
  return INDUSTRIES.filter((i) => i.demo).map((i) => ({ industry: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ industry: string }> }): Promise<Metadata> {
  const ind = industry((await params).industry);
  if (!ind) return {};
  return { title: "Talk to Hajib now", robots: { index: false } };
}

export default async function Try({ params }: { params: Promise<{ industry: string }> }) {
  const ind = industry((await params).industry);
  if (!ind || !ind.demo) notFound();
  return <TryPage ind={ind} locale="en" />;
}
