import { trialStatus, type BillingState } from "./billing";

// Emails that tell an owner, before it is a surprise, that their receptionist is about to be or
// has been limited. One email per kind per period (key), so a daily job never repeats itself.
export type NoticeKind = "trial_ending" | "trial_ended" | "minutes_80" | "minutes_100";
export type Notice = { kind: NoticeKind; key: string };

export type Usage = { state: string; period_start: string | null; used_seconds: number; allowance_minutes: number | null } | null;

export function noticesFor(billing: BillingState, callsUsed: number, usage: Usage, now: number = Date.now()): Notice[] {
  const out: Notice[] = [];
  const trial = trialStatus(billing, callsUsed, now);
  if (trial.onTrial) {
    const key = trial.endsAt ?? "trial";
    if (trial.active && trial.daysLeft <= 3) out.push({ kind: "trial_ending", key });
    if (!trial.active) out.push({ kind: "trial_ended", key });
    return out;
  }
  if (usage && usage.allowance_minutes) {
    const key = usage.period_start ?? "period";
    if (usage.state === "over") out.push({ kind: "minutes_100", key });
    else if (usage.state === "warning") out.push({ kind: "minutes_80", key });
  }
  return out;
}

export function noticeEmail(kind: NoticeKind, d: { orgName: string; daysLeft: number; site: string; usedMinutes: number; allowance: number | null }) {
  const billing = `${d.site}/dashboard/billing`;
  const lines: Record<NoticeKind, { subject: string; body: string }> = {
    trial_ending: {
      subject: `Your HAJIB.AI free trial ends in ${d.daysLeft} day${d.daysLeft === 1 ? "" : "s"}`,
      body: `Your receptionist for ${d.orgName} keeps answering until the trial ends. Pick a plan so callers keep getting full answers: ${billing}`,
    },
    trial_ended: {
      subject: "Your HAJIB.AI free trial has ended",
      body: `Hajib still answers calls for ${d.orgName}, but only to take messages. Pick a plan to turn full answers back on: ${billing}`,
    },
    minutes_80: {
      subject: "You have used 80% of your HAJIB.AI calls",
      body: `${d.orgName} has used ${d.usedMinutes} of ${d.allowance ?? 0} included calls this period. Move up a plan anytime: ${billing}`,
    },
    minutes_100: {
      subject: "Your HAJIB.AI calls are used up",
      body: `${d.orgName} has used all ${d.allowance ?? 0} included calls this period. Hajib still answers, but only to take messages, until the next period or a bigger plan: ${billing}`,
    },
  };
  const m = lines[kind];
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return { subject: m.subject, text: m.body, html: `<p>${esc(m.body).replace(billing, `<a href="${billing}">${billing}</a>`)}</p>` };
}
