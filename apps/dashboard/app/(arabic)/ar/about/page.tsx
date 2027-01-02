import { AboutPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/about", 'من نحن', 'حاجب من صنع Hajib LLC في إنديانابوليس.');
export default function Page() { return <AboutPage locale="ar" />; }
