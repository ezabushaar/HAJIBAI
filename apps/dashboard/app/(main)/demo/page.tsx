import { DemoPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/demo", 'Live demo', 'Talk to a sample business in your browser. No sign-up.');
export default function Page() { return <DemoPage locale="en" />; }
