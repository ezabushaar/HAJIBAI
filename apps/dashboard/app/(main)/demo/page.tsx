import { DemoPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/demo", 'Live demo', 'Talk to a sample business in your browser. No sign-up.');
export default async function Page({ searchParams }: { searchParams: Promise<{ d?: string }> }) { return <DemoPage locale="en" initial={(await searchParams).d} />; }
