import { ChangelogPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/changelog", 'ما الجديد', 'تحديثات المنتج المتاحة الآن، بالتاريخ.');
export default function Page() { return <ChangelogPage locale="ar" />; }
