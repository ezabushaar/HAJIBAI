import { createHash, randomUUID } from "node:crypto";
import { AccessToken, AgentDispatchClient, RoomServiceClient } from "livekit-server-sdk";
import { industry } from "@/lib/industries";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";

// "Talk to Hajib" on the public industry pages. No sign-in, so it is tightly limited: two minutes
// a call (the agent ends it), 3 demos per visitor per day, 300 a day for the whole site. If the
// limits cannot be checked, no demo starts: a public button must never run up an open bill.
const PER_VISITOR = 3;
const PER_DAY = 300;
const MINUTES = 2;

export async function POST(req: Request) {
  const c = config();
  if (!c.livekitWeb || !c.serviceKey) return Response.json({ error: "not_configured" }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { industry?: string; language?: string };
  const found = industry(String(body.industry ?? ""));
  if (!found?.demo) return Response.json({ error: "voice_unavailable" }, { status: 400 });
  // Same-site only: the button on our own pages, not someone else's site spending our minutes.
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return Response.json({ error: "voice_unavailable" }, { status: 403 });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]!.trim() || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const visitor = createHash("sha256").update(`${c.serviceKey.slice(-12)}:${day}:${ip}`).digest("hex");
  const db = adminDb();
  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const [mine, all] = await Promise.all([
    db.from("demo_calls").select("id", { count: "exact", head: true }).eq("visitor_hash", visitor).gte("created_at", since),
    db.from("demo_calls").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);
  if (mine.error || all.error) return Response.json({ error: "voice_unavailable" }, { status: 503 });
  if ((mine.count ?? 0) >= PER_VISITOR || (all.count ?? 0) >= PER_DAY) return Response.json({ error: "limit" }, { status: 429 });

  const room = `demo-${found.slug}-${randomUUID()}`;
  const lk = c.livekitWeb;
  try {
    await new RoomServiceClient(lk.httpUrl, lk.key, lk.secret).createRoom({ name: room, emptyTimeout: 30, departureTimeout: 5, maxParticipants: 2 });
    await new AgentDispatchClient(lk.httpUrl, lk.key, lk.secret).createDispatch(room, "hajib-receptionist", {
      metadata: JSON.stringify({ mode: "demo", industry: found.slug, language: body.language === "ar" ? "ar" : "en" }),
    });
  } catch (e) {
    console.error("demo call setup failed", e instanceof Error ? e.message : "unknown error");
    return Response.json({ error: "voice_unavailable" }, { status: 502 });
  }
  await db.from("demo_calls").insert({ visitor_hash: visitor, industry: found.slug, room });

  const token = new AccessToken(lk.key, lk.secret, { identity: `visitor-${randomUUID().slice(0, 8)}`, name: "Visitor", ttl: `${MINUTES + 3}m` });
  token.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false, canUpdateOwnMetadata: false });
  return Response.json({ url: lk.wsUrl, token: await token.toJwt(), minutes: MINUTES }, { headers: { "Cache-Control": "no-store" } });
}
