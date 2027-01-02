import { after } from "next/server";
import { currentOrg, supabaseServer } from "@/lib/supabase/server";
import { followLine, ipHash } from "@/lib/server/phone";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "I am here right now." Saved as the signed-in person (the database checks the location is theirs
// to use), then their direct number's 911 address follows them at the carrier.
export async function POST(req: Request) {
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ error: "signed_out" }, { status: 401 });
  // HAJIB support sessions see the dashboard; they never call, listen to or ring anyone.
  if (ctx.org.role === "support") return Response.json({ error: "support_session" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { location?: string };
  if (typeof body.location !== "string" || !UUID.test(body.location)) return Response.json({ error: "invalid" }, { status: 400 });
  const db = await supabaseServer();
  const { error } = await db.rpc("confirm_my_location", { p_org: ctx.org.id, p_location: body.location, p_ip_hash: ipHash(req) });
  if (error) return Response.json({ error: "not_allowed" }, { status: 403 });
  const org = ctx.org.id;
  const user = ctx.user.id;
  after(() => followLine(org, user).catch(() => undefined));
  return Response.json({ status: "confirmed" }, { headers: { "Cache-Control": "no-store" } });
}
