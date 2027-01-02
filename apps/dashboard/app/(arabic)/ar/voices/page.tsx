import { VoicesPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/voices", 'الأصوات واللغات', 'استمع إلى أصوات حاجب الثمانية عشر، لكل صوت عينة بالعربية والإنجليزية.');
export default function Page() { return <VoicesPage locale="ar" />; }
