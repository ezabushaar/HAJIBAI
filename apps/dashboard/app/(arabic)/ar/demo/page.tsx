import { DemoPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/demo", 'التجربة المباشرة', 'كلّم نشاطًا تجريبيًا من متصفحك، بدون تسجيل.');
export default function Page() { return <DemoPage locale="ar" />; }
