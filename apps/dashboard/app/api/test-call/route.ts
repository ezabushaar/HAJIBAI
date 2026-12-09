import { randomUUID } from "node:crypto";
import { AccessToken, AgentDispatchClient, RoomServiceClient } from "livekit-server-sdk";
import { TEST_CALL_MINUTES, testCallsLeft } from "@/lib/core/call-email";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { currentOrg } from "@/lib/supabase/server";
import { errorText, logError } from "@/lib/server/log";

// Starts a test call in the browser: a private room for this person, the receptionist sent into it
// with this organization named in the dispatch (which only this server can create), and a
// short-lived pass that lets the browser join that one room and nothing else.
export async function POST() {
  const c = config();
  if (!c.livekitWeb || !c.serviceKey) return Response.json({ error: "not_configured" }, { status: 503 });
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ error: "signed_out" }, { status: 401 });

  const { data: cfg } = await ctx.supabase.from("receptionist_configs").select("greeting").maybeSingle();
  if (!cfg?.greeting) return Response.json({ error: "no_greeting" }, { status: 409 });

  const db = adminDb();
  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const { count } = await db
    .from("web_test_calls")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", ctx.org.id)
    .gte("created_at", since);
  if (!testCallsLeft(count ?? 0)) return Response.json({ error: "limit" }, { status: 429 });

  const room = `web-test-${randomUUID()}`;
  const lk = c.livekitWeb;
  try {
    await new RoomServiceClient(lk.httpUrl, lk.key, lk.secret).createRoom({
      name: room,
      emptyTimeout: 60,
      departureTimeout: 5,
      maxParticipants: 3,
    });
    await new AgentDispatchClient(lk.httpUrl, lk.key, lk.secret).createDispatch(room, "hajib-receptionist", {
      metadata: JSON.stringify({ mode: "web_test", org_id: ctx.org.id }),
    });
  } catch (e) {
    await logError("test call setup failed", { error: errorText(e) });
    return Response.json({ error: "voice_unavailable" }, { status: 502 });
  }
  await db.from("web_test_calls").insert({ organization_id: ctx.org.id, user_id: ctx.user.id, room });

  const token = new AccessToken(lk.key, lk.secret, {
    identity: `owner-${ctx.user.id.slice(0, 8)}-${randomUUID().slice(0, 6)}`,
    name: "Test caller",
    ttl: `${TEST_CALL_MINUTES + 5}m`,
  });
  token.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false, canUpdateOwnMetadata: false });
  return Response.json(
    { url: lk.wsUrl, token: await token.toJwt(), minutes: TEST_CALL_MINUTES, left: testCallsLeft((count ?? 0) + 1) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
