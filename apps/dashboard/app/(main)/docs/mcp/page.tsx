import { McpDocs } from "@/components/site/pages";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("en", "/docs/mcp", "MCP setup for developers", "Connect Hajib to an AI assistant with a remote MCP server: setup, tools, key scopes and limits.", { enOnly: true });
export default function Page() { return <McpDocs />; }
