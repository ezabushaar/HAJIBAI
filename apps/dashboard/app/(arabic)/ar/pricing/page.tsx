import { PricingPage } from "@/components/site/pricing";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/pricing", "الأسعار: خطط تبدأ من 19 دولارًا شهريًا", "كل خطة فيها كل الميزات. تجربة مجانية ١٤ يومًا أو ٥٠ مكالمة، بدون بطاقة.");
export default function Page() { return <PricingPage locale="ar" />; }
