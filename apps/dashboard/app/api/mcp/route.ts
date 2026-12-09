import { authenticate, business, callStats, getCall, listCalls, listContacts, listMessages, setMessageStatus, type ApiAuth } from "@/lib/server/api-data";

// HAJIB.AI as an MCP server (Streamable HTTP, stateless, JSON responses). Connect Claude, ChatGPT
// or any MCP client to https://<your site>/api/mcp with the header "Authorization: Bearer hjb_...".
const PROTOCOL = "2025-06-18";

type Tool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  write?: boolean;
  run: (a: ApiAuth, args: Record<string, unknown>) => Promise<unknown>;
};

const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });

const TOOLS: Tool[] = [
  { name: "get_business", description: "The business this key belongs to: name, kind, time zone, phone numbers and whether the receptionist is live.", inputSchema: obj(), run: (a) => business(a) },
  {
    name: "call_stats",
    description: "Totals for the last N days: calls, answered, average length, new leads, orders, urgent and upset callers, messages still waiting.",
    inputSchema: obj({ days: { type: "integer", minimum: 1, maximum: 90, description: "Days back, 7 by default" } }),
    run: (a, x) => callStats(a, x.days),
  },
  {
    name: "list_calls",
    description: "Recent calls, newest first, with the AI summary and tags. Set to_check to get only calls the receptionist flagged for the owner to check.",
    inputSchema: obj({ limit: { type: "integer", minimum: 1, maximum: 100 }, since: { type: "string", description: "ISO date or time" }, to_check: { type: "boolean" } }),
    run: (a, x) => listCalls(a, { limit: x.limit, since: x.since, toCheck: x.to_check === true }),
  },
  { name: "get_call", description: "One call with its full transcript (if transcripts are on).", inputSchema: obj({ call_id: { type: "string" } }, ["call_id"]), run: (a, x) => getCall(a, x.call_id) },
  {
    name: "list_messages",
    description: "Messages and orders callers left. status: new, seen, done, or open (anything not done).",
    inputSchema: obj({ status: { type: "string", enum: ["new", "seen", "done", "open"] }, limit: { type: "integer", minimum: 1, maximum: 100 } }),
    run: (a, x) => listMessages(a, { status: x.status, limit: x.limit }),
  },
  {
    name: "set_message_status",
    description: "Mark a message new, seen or done. Needs a key with write access.",
    inputSchema: obj({ message_id: { type: "string" }, status: { type: "string", enum: ["new", "seen", "done"] } }, ["message_id", "status"]),
    write: true,
    run: (a, x) => setMessageStatus(a, x.message_id, x.status),
  },
  {
    name: "list_contacts",
    description: "People who called: name, number, notes, how many times and when they last called. Optional search by name or number.",
    inputSchema: obj({ search: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 200 } }),
    run: (a, x) => listContacts(a, { search: x.search, limit: x.limit }),
  },
];

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const reply = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function answer(a: ApiAuth, m: Rpc) {
  switch (m.method) {
    case "initialize":
      return reply(m.id, {
        protocolVersion: PROTOCOL,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "hajib-ai", title: "HAJIB.AI receptionist", version: "1.0.0" },
        instructions: "Read this business's calls, messages, orders and callers from its HAJIB.AI receptionist. Calls flagged to_check need the owner's attention.",
      });
    case "ping":
      return reply(m.id, {});
    case "tools/list":
      return reply(m.id, {
        tools: TOOLS.filter((t) => !t.write || a.canWrite).map(({ name, description, inputSchema, write }) => ({
          name,
          description,
          inputSchema,
          annotations: { readOnlyHint: !write },
        })),
      });
    case "tools/call": {
      const name = String(m.params?.name ?? "");
      const tool = TOOLS.find((t) => t.name === name);
      if (!tool) return fail(m.id, -32602, `Unknown tool: ${name}`);
      try {
        const data = await tool.run(a, (m.params?.arguments as Record<string, unknown>) ?? {});
        const text = JSON.stringify(data ?? { error: "not_found" }, null, 2);
        return reply(m.id, { content: [{ type: "text", text }], isError: data == null || (typeof data === "object" && data !== null && "ok" in data && !(data as { ok: boolean }).ok) });
      } catch {
        return reply(m.id, { content: [{ type: "text", text: "That data is not available right now. Try again in a moment." }], isError: true });
      }
    }
    default:
      return fail(m.id, -32601, `Method not found: ${m.method}`);
  }
}

export async function POST(req: Request) {
  const a = await authenticate(req.headers);
  if (!a) {
    return Response.json(fail(null, -32001, "Unauthorized: send Authorization: Bearer <your HAJIB API key>"), {
      status: 401,
      headers: { "www-authenticate": 'Bearer realm="hajib"' },
    });
  }
  let body: Rpc | Rpc[];
  try {
    body = await req.json();
  } catch {
    return Response.json(fail(null, -32700, "Parse error"), { status: 400 });
  }
  const list = Array.isArray(body) ? body : [body];
  const out = [];
  for (const m of list) {
    // Notifications (no id) get no reply.
    if (m.id === undefined) continue;
    out.push(await answer(a, m));
  }
  if (!out.length) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(body) ? out : out[0], { headers: { "mcp-protocol-version": PROTOCOL } });
}

export async function GET() {
  return new Response("Use POST. This MCP server does not open a stream.", { status: 405, headers: { allow: "POST" } });
}
