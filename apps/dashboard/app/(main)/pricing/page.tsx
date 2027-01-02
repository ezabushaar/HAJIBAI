import { PricingPage } from "@/components/site/pricing";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/pricing", "Pricing: plans from $19 a month", "Every plan has every feature. Lite $19 for 40 calls, Starter $49 for 150, Growth $99 for 350, Pro $199 for 800. Free trial, 14 days or 50 calls, no card.");
export default function Page() { return <PricingPage locale="en" />; }
