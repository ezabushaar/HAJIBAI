import { FeaturesIndex } from "@/components/site/features";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/features", "Features", "Call answering, approved answers, call routing, appointments, messages and integrations. Every feature on every plan.");
export default function Page() { return <FeaturesIndex locale="en" />; }
