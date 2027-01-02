import { ChangelogPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/changelog", "What's new", 'Dated product updates that are live for every business.');
export default function Page() { return <ChangelogPage locale="en" />; }
