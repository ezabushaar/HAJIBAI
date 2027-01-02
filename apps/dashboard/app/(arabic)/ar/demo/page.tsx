import { DemoPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/demo", 'التجربة المباشرة', 'كلّم نشاطًا تجريبيًا من متصفحك، بدون تسجيل.');
export default async function Page({ searchParams }: { searchParams: Promise<{ d?: string }> }) { return <DemoPage locale="ar" initial={(await searchParams).d} />; }
