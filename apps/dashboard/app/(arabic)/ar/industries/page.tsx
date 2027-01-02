import { IndustriesIndex } from "@/components/site/pages";
import { INDUSTRY_PAGES } from "@/lib/site/industry-pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/industries", 'القطاعات', 'اعرف كيف يتولى حاجب مكالمات المطاعم وخدمات المنازل والصالونات والجملة والمساجد والمتاجر والعيادات والورش والعقارات والمحاماة.');
export default function Page() {
  const lines = Object.fromEntries(Object.entries(INDUSTRY_PAGES).map(([k, v]) => [k, v.ar.line]));
  return <IndustriesIndex locale="ar" lines={lines} />;
}
