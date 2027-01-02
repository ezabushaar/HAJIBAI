import { McpPage } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/integrations/mcp", 'Use Hajib with Claude (MCP)', 'Ask Claude about your calls, or update answers, greeting and hours by chat. Read-only or change keys.');
export default function Page() { return <McpPage locale="en" />; }
