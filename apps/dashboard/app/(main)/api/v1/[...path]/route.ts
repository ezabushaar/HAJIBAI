import { authenticate, business, callStats, getCall, listBookings, listCalls, listContacts, listMessages, setMessageStatus } from "@/lib/server/api-data";

// The HAJIB.AI public API, version 1. Authenticate with "Authorization: Bearer hjb_...".
// Docs: /dashboard/integrations. Every answer is JSON; errors are {"error": "<code>"}.
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function handle(req: Request, path: string[]) {
  const auth = await authenticate(req.headers);
  if (!auth) return json({ error: "unauthorized", hint: "Send Authorization: Bearer <your HAJIB API key>" }, 401);
  const url = new URL(req.url);
  const p = url.searchParams;
  const [a, b, c] = path;
  try {
    if (req.method === "GET") {
      if (a === "me" && !b) return json({ business: await business(auth) });
      if (a === "calls" && !b) return json({ calls: await listCalls(auth, { limit: p.get("limit"), since: p.get("since"), toCheck: p.get("to_check") === "true" }) });
      if (a === "calls" && b && !c) {
        const call = await getCall(auth, b);
        return call ? json({ call }) : json({ error: "not_found" }, 404);
      }
      if (a === "messages" && !b) return json({ messages: await listMessages(auth, { status: p.get("status"), limit: p.get("limit") }) });
      if (a === "contacts" && !b) return json({ contacts: await listContacts(auth, { limit: p.get("limit"), search: p.get("search") }) });
      if (a === "bookings" && !b) return json({ bookings: await listBookings(auth, { limit: p.get("limit") }) });
      if (a === "stats" && !b) return json({ stats: await callStats(auth, p.get("days")) });
    }
    if (req.method === "PATCH" && a === "messages" && b && !c) {
      const body = (await req.json().catch(() => ({}))) as { status?: unknown };
      const r = await setMessageStatus(auth, b, body.status);
      if (!r.ok) return json({ error: r.error }, r.error === "not_found" ? 404 : r.error === "read_only_key" ? 403 : 400);
      return json({ message: r.message });
    }
  } catch {
    return json({ error: "unavailable" }, 503);
  }
  return json({ error: "not_found" }, 404);
}

type Ctx = { params: Promise<{ path: string[] }> };
export async function GET(req: Request, ctx: Ctx) {
  return handle(req, (await ctx.params).path);
}
export async function PATCH(req: Request, ctx: Ctx) {
  return handle(req, (await ctx.params).path);
}
