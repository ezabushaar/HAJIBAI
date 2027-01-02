import { IndustriesIndex } from "@/components/site/pages";
import { INDUSTRY_PAGES } from "@/lib/site/industry-pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/industries", 'Industries', 'See how Hajib handles calls for restaurants, home services, salons, wholesale, masjids, retail, clinics, auto repair, real estate and law firms.');
export default function Page() {
  const lines = Object.fromEntries(Object.entries(INDUSTRY_PAGES).map(([k, v]) => [k, v.en.line]));
  return <IndustriesIndex locale="en" lines={lines} />;
}
