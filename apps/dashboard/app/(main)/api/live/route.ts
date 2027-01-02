import { randomUUID } from "node:crypto";
import { AccessToken } from "livekit-server-sdk";
import { config } from "@/lib/server/env";
import { canManage, currentOrg } from "@/lib/supabase/server";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A pass into a call that is happening now, for the organization's own people.
// Listen: hear both sides, cannot speak. Take over: owners and admins only; the receptionist sees
// the "takeover-" identity, says it is connecting the caller to the team, and leaves.
// The call is read through the signed-in user's own database access, so another organization's
// call is simply not found.
export async function POST(req: Request) {
  const lk = config().livekitWeb;
  if (!lk) return Response.json({ error: "not_configured" }, { status: 503 });
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ error: "signed_out" }, { status: 401 });
  // HAJIB support sessions see the dashboard; they never call, listen to or ring anyone.
  if (ctx.org.role === "support") return Response.json({ error: "support_session" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const callId = String(body?.call_id ?? "");
  const mode = body?.mode === "takeover" ? "takeover" : "listen";
  if (!ID.test(callId)) return Response.json({ error: "bad_request" }, { status: 400 });
  if (mode === "takeover" && !canManage(ctx.org.role)) return Response.json({ error: "role" }, { status: 403 });

  const [{ data: call }, { data: cfg }] = await Promise.all([
    ctx.supabase.from("calls").select("id, room_name, duration_seconds, started_at").eq("id", callId).maybeSingle(),
    ctx.supabase.from("receptionist_configs").select("live_listen").maybeSingle(),
  ]);
  if (!cfg?.live_listen) return Response.json({ error: "off" }, { status: 409 });
  const fresh = call && Date.now() - Date.parse(call.started_at as string) < 90 * 60_000;
  if (!call || call.duration_seconds != null || !call.room_name || !fresh) return Response.json({ error: "ended" }, { status: 410 });

  const token = new AccessToken(lk.key, lk.secret, {
    identity: `${mode === "takeover" ? "takeover" : "listen"}-${ctx.user.id.slice(0, 8)}-${randomUUID().slice(0, 6)}`,
    name: mode === "takeover" ? "Team member" : "Listener",
    ttl: "30m",
  });
  token.addGrant({
    room: call.room_name as string,
    roomJoin: true,
    canSubscribe: true,
    canPublish: mode === "takeover",
    canPublishData: false,
    hidden: mode === "listen",
  });
  return Response.json({ url: lk.wsUrl, token: await token.toJwt(), mode }, { headers: { "Cache-Control": "no-store" } });
}
