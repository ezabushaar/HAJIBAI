import { briefingDue, briefingEmail, isOverdue, revenueEstimate } from "@/lib/core/insights";
import { formatPhone } from "@/lib/core/phone";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { sendMail } from "@/lib/server/mailer";

export const maxDuration = 60;

// The morning briefing. Vercel runs this twice a day (13:00 and 16:00 UTC), so every US time zone
// gets it after 7 in the morning. Each organization is claimed for the day in one update before
// anything is sent, so running it again, or by anyone, never sends a second email that day.
export async function GET(req: Request) {
  const c = config();
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!c.smtp || !c.serviceKey) return Response.json({ sent: 0, reason: "not_configured" });

  const db = adminDb();
  const { data: configs } = await db
    .from("receptionist_configs")
    .select("organization_id, display_name, timezone, briefing_sent_on, job_value_cents, close_rate")
    .eq("morning_briefing", true)
    .limit(500);

  const since = new Date(Date.now() - 86_400_000).toISOString();
  let sent = 0;
  for (const cfg of configs ?? []) {
    const { due, today } = briefingDue((cfg.timezone as string) || "UTC", (cfg.briefing_sent_on as string) ?? null);
    if (!due) continue;
    const org = cfg.organization_id as string;
    const { data: claimed } = await db
      .from("receptionist_configs")
      .update({ briefing_sent_on: today })
      .eq("organization_id", org)
      .or(`briefing_sent_on.is.null,briefing_sent_on.neq.${today}`)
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
    });
    if (await sendMail(emails, mail)) sent++;
  }
  return Response.json({ sent });
}
