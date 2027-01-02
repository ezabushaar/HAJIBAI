import { IntegrationsPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/integrations", 'Integrations', 'Google Calendar, Microsoft Outlook, HubSpot, GoHighLevel, Zapier, Make, Claude through MCP and a REST API.');
export default function Page() { return <IntegrationsPage locale="en" />; }
