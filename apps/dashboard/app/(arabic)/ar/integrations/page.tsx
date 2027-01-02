import { IntegrationsPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("ar", "/integrations", 'الربط مع أدواتك', 'تقويم جوجل وأوتلوك وHubSpot وGoHighLevel وZapier وMake وClaude عبر MCP وواجهة REST.');
export default function Page() { return <IntegrationsPage locale="ar" />; }
