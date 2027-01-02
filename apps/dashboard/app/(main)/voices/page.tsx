import { VoicesPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/voices", 'Voices and languages', 'Listen to all 18 Hajib voices, each with an English and an Arabic sample. Standard, Gulf, Saudi, Levantine and Syrian Arabic.');
export default function Page() { return <VoicesPage locale="en" />; }
