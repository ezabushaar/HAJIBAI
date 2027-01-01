import { noticeEmail, noticesFor, type Usage } from "@/lib/core/account-notices";
import type { BillingState } from "@/lib/core/billing";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { sendMail } from "@/lib/server/mailer";

export const maxDuration = 60;

// Daily: warns owners before the trial ends, when it has ended, and at 80% and 100% of their
// minutes. Each notice is claimed in account_notices before it is sent, so it goes out once.
export async function GET(req: Request) {
  const c = config();
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!c.smtp || !c.serviceKey) return Response.json({ sent: 0, reason: "not_configured" });

  const db = adminDb();
  const { data: bills } = await db
    .from("billing_accounts")
    .select("organization_id, plan, status, trial_ends_at, trial_call_limit")
    .neq("plan", "pilot")
    .limit(1000);
  let sent = 0;
  for (const b of bills ?? []) {
    const org = b.organization_id as string;
    const billing = b as unknown as BillingState;
    const [{ count }, usageRes] = await Promise.all([
      db.from("calls").select("id", { count: "exact", head: true }).eq("organization_id", org),
      db.rpc("usage_check", { p_org: org }),
    ]);
    const usage = ((Array.isArray(usageRes.data) ? usageRes.data[0] : usageRes.data) ?? null) as Usage;
    const due = noticesFor(billing, count ?? 0, usage);
    if (!due.length) continue;

    const [{ data: cfg }, { data: members }] = await Promise.all([
      db.from("receptionist_configs").select("display_name").eq("organization_id", org).maybeSingle(),
      db.from("memberships").select("user_id").eq("organization_id", org).in("role", ["owner", "admin"]).limit(5),
    ]);
    const emails: string[] = [];
    for (const m of members ?? []) {
      const { data } = await db.auth.admin.getUserById(m.user_id as string);
      if (data.user?.email) emails.push(data.user.email);
    }
    if (!emails.length) continue;
    for (const n of due) {
      // Claimed first: a second run, or a run at the same time, finds the row and skips.
      const { error } = await db.from("account_notices").insert({ organization_id: org, kind: n.kind, period_key: n.key });
      if (error) continue;
      const trialEnd = Date.parse(String(b.trial_ends_at ?? ""));
      const mail = noticeEmail(n.kind, {
        orgName: (cfg?.display_name as string) || "your business",
        daysLeft: Number.isFinite(trialEnd) ? Math.max(1, Math.ceil((trialEnd - Date.now()) / 86_400_000)) : 0,
        site: c.siteUrl,
        usedMinutes: Math.ceil((usage?.used_seconds ?? 0) / 180),
        allowance: usage?.allowance_minutes != null ? Math.floor(usage.allowance_minutes / 3) : null,
      });
      if (await sendMail(emails, mail)) sent++;
    }
  }
  return Response.json({ sent });
}
