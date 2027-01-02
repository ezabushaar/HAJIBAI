import { createHash, randomUUID } from "node:crypto";
import { AccessToken, AgentDispatchClient, RoomServiceClient } from "livekit-server-sdk";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";

const CHATS_PER_VISITOR_PER_DAY = 10;
const CHATS_PER_BUSINESS_PER_DAY = 300;

// Starts a website chat: checks the business turned chat on, keeps daily limits, sends the
// receptionist into a private room in chat mode, and gives the visitor a pass for that room only.
export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const c = config();
  if (!c.livekitWeb || !c.serviceKey) return Response.json({ error: "not_configured" }, { status: 503 });
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(key)) return Response.json({ error: "not_found" }, { status: 404 });
  const db = adminDb();
  const { data: cfg } = await db.from("receptionist_configs").select("organization_id, chat_enabled, published").eq("chat_key", key).maybeSingle();
  if (!cfg?.chat_enabled || !cfg.published) return Response.json({ error: "not_found" }, { status: 404 });
  const org = String(cfg.organization_id);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const visitor = createHash("sha256").update(`${ip}|${org}|hajib-chat`).digest("hex").slice(0, 32);
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const [{ count: mine }, { count: all }] = await Promise.all([
    db.from("web_chats").select("id", { count: "exact", head: true }).eq("visitor_hash", visitor).gte("created_at", since),
    db.from("web_chats").select("id", { count: "exact", head: true }).eq("organization_id", org).gte("created_at", since),
  ]);
  if ((mine ?? 0) >= CHATS_PER_VISITOR_PER_DAY || (all ?? 0) >= CHATS_PER_BUSINESS_PER_DAY) {
    return Response.json({ error: "limit" }, { status: 429 });
  }

  // An active business with minutes left, like a phone call.
  const [{ data: o }, { data: use }] = await Promise.all([
    db.from("organizations").select("status").eq("id", org).maybeSingle(),
    db.rpc("usage_check", { p_org: org }).maybeSingle(),
  ]);
  if (o?.status !== "active") return Response.json({ error: "not_found" }, { status: 404 });
  const u = (use as { state?: string; at_limit?: string } | null) ?? null;
  if (u?.state === "over" && u.at_limit !== "continue") return Response.json({ error: "limit" }, { status: 429 });

  // Counted before anything is started, so parallel requests cannot slip past the limits.
  const room = `chat-${randomUUID()}`;
  const { error: logError } = await db.from("web_chats").insert({ organization_id: org, room, visitor_hash: visitor });
  if (logError) return Response.json({ error: "unavailable" }, { status: 503 });
  const lk = c.livekitWeb;
  try {
    await new RoomServiceClient(lk.httpUrl, lk.key, lk.secret).createRoom({ name: room, emptyTimeout: 120, departureTimeout: 30, maxParticipants: 2 });
    await new AgentDispatchClient(lk.httpUrl, lk.key, lk.secret).createDispatch(room, "hajib-receptionist", {
      metadata: JSON.stringify({ mode: "chat", org_id: org }),
    });
  } catch (e) {
    console.error("chat setup failed", e instanceof Error ? e.message : "unknown error");
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
  const token = new AccessToken(lk.key, lk.secret, { identity: `visitor-${randomUUID().slice(0, 12)}`, name: "Website visitor", ttl: "30m" });
  token.addGrant({ room, roomJoin: true, canPublish: false, canSubscribe: true, canPublishData: true, canUpdateOwnMetadata: false });
  return Response.json({ url: lk.wsUrl, token: await token.toJwt() }, { headers: { "Cache-Control": "no-store" } });
}
