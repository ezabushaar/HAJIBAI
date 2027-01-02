import { McpPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/integrations/mcp", 'استخدم حاجب مع Claude', 'اسأل Claude عن مكالماتك، أو عدّل الإجابات والترحيب والمواعيد بالمحادثة.');
export default function Page() { return <McpPage locale="ar" />; }
