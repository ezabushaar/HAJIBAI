import "server-only";

import { briefingDue, briefingEmail, isOverdue, revenueEstimate, weeklyDue } from "@/lib/core/insights";
import { formatPhone } from "@/lib/core/phone";
import { adminDb } from "./admin-db";
import { config } from "./env";
import { sendMail } from "./mailer";

// The daily (morning) and weekly summaries. Each organization is claimed for the period in one
// update before anything is sent, so running it again, or by anyone, never sends a second email.
export async function sendSummaries(kind: "daily" | "weekly"): Promise<{ sent: number; reason?: string }> {
  const c = config();
  if (!c.smtp || !c.serviceKey) return { sent: 0, reason: "not_configured" };
  const week = kind === "weekly";
  const flagCol = week ? "weekly_digest" : "morning_briefing";
  const sentCol = week ? "weekly_sent_on" : "briefing_sent_on";
  const db = adminDb();
  const { data: configs } = await db
    .from("receptionist_configs")
    .select(`organization_id, display_name, timezone, ${sentCol}, job_value_cents, close_rate`)
    .eq(flagCol, true)
    .limit(500);

  const since = new Date(Date.now() - (week ? 7 : 1) * 86_400_000).toISOString();
  let sent = 0;
  for (const cfg of configs ?? []) {
    const row = cfg as unknown as Record<string, unknown>;
    const { due, today } = (week ? weeklyDue : briefingDue)((row.timezone as string) || "UTC", (row[sentCol] as string) ?? null);
    if (!due) continue;
    const org = cfg.organization_id as string;
    const { data: claimed } = await db
      .from("receptionist_configs")
      .update({ [sentCol]: today })
      .eq("organization_id", org)
      .or(`${sentCol}.is.null,${sentCol}.neq.${today}`)
      .select("organization_id")
      .maybeSingle();
    if (!claimed) continue;

    const [calls, waiting, members] = await Promise.all([
      db.from("calls").select("tags").eq("organization_id", org).gte("started_at", since).limit(2000),
      db.from("messages").select("caller_name, body, urgency, status, created_at", { count: "exact" }).eq("organization_id", org).neq("status", "done").order("created_at", { ascending: true }).limit(8),
      db.from("memberships").select("user_id").eq("organization_id", org).in("role", ["owner", "admin"]).limit(5),
    ]);
    const rows = (calls.data ?? []) as Array<{ tags: string[] | null }>;
    // Calls to check: read on its own so the digest still goes out if this query fails.
    let toCheck: Array<{ id: string; name: string; reason: string }> = [];
    try {
      const { data: flagged } = await db
        .from("calls")
        .select("id, caller_e164, review_reason")
        .eq("organization_id", org)
        .not("review_reason", "is", null)
        .is("reviewed_at", null)
        .order("started_at", { ascending: false })
        .limit(5);
      toCheck = (flagged ?? []).map((f) => ({
        id: f.id as string,
        name: f.caller_e164 ? formatPhone(f.caller_e164 as string) : "Unknown caller",
        reason: f.review_reason as string,
      }));
    } catch {}
    const has = (t: string) => rows.filter((r) => r.tags?.includes(t)).length;
    const owed = waiting.data ?? [];
    if (!rows.length && !owed.length && !toCheck.length) continue; // a quiet day with nothing owed: no email

    const emails: string[] = [];
    for (const m of members.data ?? []) {
      const { data } = await db.auth.admin.getUserById(m.user_id as string);
      if (data.user?.email) emails.push(data.user.email);
    }
    const mail = briefingEmail({
      orgName: (cfg.display_name as string) || "Your business",
      calls: rows.length,
      leads: has("new_lead"),
      complaints: has("complaint"),
      orders: has("order"),
      newMessages: owed.map((m) => ({
        name: (m.caller_name as string) || "Unknown caller",
        body: m.body as string,
        urgent: m.urgency === "urgent",
        overdue: isOverdue({ created_at: m.created_at as string, status: m.status as string }),
      })),
      estimateCents: revenueEstimate(has("new_lead"), (cfg.job_value_cents as number) ?? 0, (cfg.close_rate as number) ?? 0),
      siteUrl: c.siteUrl,
      toCheck,
      period: week ? "week" : "day",
    });
    if (await sendMail(emails, mail)) sent++;
  }
  return { sent };
}
