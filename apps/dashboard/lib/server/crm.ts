import "server-only";

import { type CallForCrm, syncGoHighLevel, syncHubSpot } from "@/lib/core/crm-sync";
import { adminDb } from "./admin-db";
import { openToken } from "./calendar";

// Sends a finished call to every CRM the organization connected. Claimed once per call
// (crm_synced_at), so a retry never adds a second note. Never throws.
export async function syncCallToCrm(callId: string): Promise<number> {
  const db = adminDb();
  const { data: call } = await db
    .from("calls")
    .update({ crm_synced_at: new Date().toISOString() })
    .eq("id", callId)
    .is("crm_synced_at", null)
    .not("duration_seconds", "is", null)
    .select("organization_id, caller_e164, started_at, duration_seconds, summary")
    .maybeSingle();
  if (!call?.caller_e164) return 0;
  const org = String(call.organization_id);
  const { data: priv } = await db.from("receptionist_configs").select("privacy_mode").eq("organization_id", org).maybeSingle();
  if (priv?.privacy_mode) return 0; // privacy mode: nothing leaves for outside CRMs
  const { data: conns } = await db.from("crm_connections").select("kind, token_enc, account_ref").eq("organization_id", org).eq("enabled", true);
  if (!conns?.length) return 0;
  const [{ data: o }, { data: msg }] = await Promise.all([
    db.from("organizations").select("name").eq("id", org).maybeSingle(),
    db.from("messages").select("caller_name").eq("call_id", callId).not("caller_name", "is", null).limit(1).maybeSingle(),
  ]);
  const c: CallForCrm = {
    phone: String(call.caller_e164),
    name: String(msg?.caller_name ?? ""),
    summary: String(call.summary ?? ""),
    startedAt: String(call.started_at),
    minutes: Math.max(1, Math.round(Number(call.duration_seconds ?? 0) / 60)),
    business: String(o?.name ?? "business"),
  };
  let sent = 0;
  for (const conn of conns) {
    try {
      const token = openToken(String(conn.token_enc));
      if (conn.kind === "hubspot") await syncHubSpot(fetch, token, c);
      else await syncGoHighLevel(fetch, token, String(conn.account_ref), c);
      sent++;
      await db.from("crm_connections").update({ last_error: null, last_synced_at: new Date().toISOString() }).eq("organization_id", org).eq("kind", conn.kind);
    } catch (e) {
      await db
        .from("crm_connections")
        .update({ last_error: e instanceof Error ? e.message.slice(0, 200) : "sync failed" })
        .eq("organization_id", org)
        .eq("kind", conn.kind);
    }
  }
  return sent;
}
