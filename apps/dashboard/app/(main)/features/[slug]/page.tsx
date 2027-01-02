import { notFound } from "next/navigation";
import { FEATURE_SLUGS, FeaturePage, featureMeta, type FeatureSlug } from "@/components/site/features";
import { pageMeta } from "@/lib/seo";

export const dynamicParams = false;
export function generateStaticParams() { return FEATURE_SLUGS.map((slug) => ({ slug })); }
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!FEATURE_SLUGS.includes(slug as FeatureSlug)) return {};
  const m = featureMeta("en", slug as FeatureSlug);
  return pageMeta("en", `/features/${slug}`, m.title, m.description);
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!FEATURE_SLUGS.includes(slug as FeatureSlug)) notFound();
  return <FeaturePage locale="en" slug={slug as FeatureSlug} />;
}
