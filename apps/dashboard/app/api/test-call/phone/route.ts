import { randomUUID } from "node:crypto";
import { AgentDispatchClient, RoomServiceClient, SipClient } from "livekit-server-sdk";
import { PHONE_TESTS_PER_DAY, testCallNumber } from "@/lib/core/call-email";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { outboundRoute } from "@/lib/server/outbound";
import { canManage, currentOrg } from "@/lib/supabase/server";

export const maxDuration = 60;

// "Call my phone": the receptionist rings the owner's own phone as a test. Owners and admins
// only, from the organization's own number, US and Canada numbers only, no daily cap for now (plan limits come later),
// nothing logged as a call. The dispatch names the organization and test mode; only this server
// (with the platform key) can create it.
export async function POST(req: Request) {
  const c = config();
  // A real phone call: it needs the outbound trunk and the ALLOW_REAL_OUTBOUND switch, like the Dialer.
  if (!c.livekitWeb || !c.serviceKey || !c.outboundTrunkId || !c.allowRealOutbound) {
    return Response.json({ error: "not_configured" }, { status: 503 });
  }
  const trunk = c.outboundTrunkId;
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ error: "signed_out" }, { status: 401 });
  if (!canManage(ctx.org.role)) return Response.json({ error: "role" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const to = testCallNumber(String(body?.phone ?? ""));
  if (!to) return Response.json({ error: "bad_number" }, { status: 400 });

  const { data: cfg } = await ctx.supabase.from("receptionist_configs").select("greeting").maybeSingle();
  if (!cfg?.greeting) return Response.json({ error: "no_greeting" }, { status: 409 });
  // The org's main number on the trunk that can send it (Telnyx numbers need Telnyx outbound).
  const route = await outboundRoute(ctx.org.id, trunk);
  if (!route) return Response.json({ error: "telnyx_outbound_off" }, { status: 409 });

  const db = adminDb();
  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const { count } = await db
    .from("web_test_calls")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.org.id)
    .like("room", "phone-test-%")
    .gte("created_at", since);
  if ((count ?? 0) >= PHONE_TESTS_PER_DAY) return Response.json({ error: "limit" }, { status: 429 });

  const lk = c.livekitWeb;
  const room = `phone-test-${randomUUID()}`;
  await db.from("web_test_calls").insert({ organization_id: ctx.org.id, user_id: ctx.user.id, room });
  try {
    await new RoomServiceClient(lk.httpUrl, lk.key, lk.secret).createRoom({ name: room, emptyTimeout: 60, departureTimeout: 5, maxParticipants: 4 });
    await new AgentDispatchClient(lk.httpUrl, lk.key, lk.secret).createDispatch(room, "hajib-receptionist", {
      metadata: JSON.stringify({ mode: "phone_test", org_id: ctx.org.id }),
    });
    // Starts ringing and returns; the receptionist greets the owner once they pick up.
    await new SipClient(lk.httpUrl, lk.key, lk.secret).createSipParticipant(route.trunk, to, room, {
      fromNumber: route.from,
      participantIdentity: "test-callee",
      participantName: "Test call",
      ringingTimeout: 30,
      maxCallDuration: 200,
    });
  } catch (e) {
    console.error("phone test failed", e instanceof Error ? e.message : "unknown error");
    return Response.json({ error: "call_failed" }, { status: 502 });
  }
  return Response.json({ ok: true });
}
