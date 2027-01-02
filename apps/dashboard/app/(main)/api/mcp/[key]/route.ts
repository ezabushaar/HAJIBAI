import { GET as mcpGet, POST as mcpPost } from "../route";

// The same MCP server with the API key in the address: https://<site>/api/mcp/hjb_...
// Claude's "Add custom connector" box cannot send an Authorization header (it only does OAuth or
// no sign-in), so this private link is how a business connects Claude. Anyone holding the link can
// read this business's calls, exactly like holding the key; revoking the key closes the link too.
export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const headers = new Headers(req.headers);
  headers.set("authorization", `Bearer ${decodeURIComponent(key)}`);
  return mcpPost(new Request(req.url, { method: "POST", headers, body: await req.text() }));
}

export async function GET() {
  return mcpGet();
}
