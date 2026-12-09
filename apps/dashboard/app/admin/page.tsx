import type { Metadata } from "next";
import { OverviewView, type OverviewData } from "@/components/admin/overview";
import { dailyTotals, HANG_UP_SECONDS, kpis, money, num, parseRange, RANGES, SEGMENTS, segmentOf } from "@/lib/core/admin";
import { cohorts, dueState, healthFlags } from "@/lib/core/admin-tools";
import { loadDaily, loadMrr, loadRevenue, loadOrgRows, requirePlatformAdmin, stripeMode } from "@/lib/server/admin";
import { loadCrmAccounts, loadOpenTasks } from "@/lib/server/admin-tools";

export const metadata: Metadata = { title: "Platform admin" };
export const dynamic = "force-dynamic";

const pct = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`;


// Every number on this page is counted from the database or read from Stripe. When a source is
// missing or fails, the page says so instead of showing a number.
export default async function AdminOverview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const range = parseRange((await searchParams).range);
  const now = Date.now();
  const [orgRes, dailyRes, crmRes, tasksRes] = await Promise.all([loadOrgRows(range), loadDaily(range), loadCrmAccounts(), loadOpenTasks()]);
  const rows = orgRes.ok ? orgRes.data : [];
  const k = kpis(rows, now);
  const subIds = new Set(rows.map((r) => r.stripe_subscription_id).filter((x): x is string => !!x));
  const [mrrRes, revenueRes] = orgRes.ok ? await Promise.all([loadMrr(subIds), loadRevenue(subIds)]) : [null, null];
  const days = dailyRes.ok ? dailyRes.data : [];
  const t = dailyTotals(days);
  const finishedCalls = t.answered + t.hangUps;
  const mode = stripeMode();
  const attention = rows.filter((r) => healthFlags(r, now).length).length;
  const dueNow = (d: string | null | undefined) => ["overdue", "today"].includes(dueState(d, now));
  const followUps = crmRes.ok ? [...crmRes.data.values()].filter((c) => dueNow(c.next_follow_up)).length : null;
  const tasksDue = tasksRes.ok ? tasksRes.data.filter((t) => dueNow(t.due_on)).length : null;

  const points = days.map((d) => ({
    label: String(d.day).slice(0, 10),
    values: {
      signups: num(d.signups),
      answered: num(d.answered),
      hang_ups: num(d.hang_ups),
      unfinished: num(d.unfinished),
      minutes: Math.ceil(num(d.seconds) / 60),
    },
  }));

  const mrrValue = !mrrRes
    ? "Not available"
    : !mrrRes.ok
      ? "Not available"
      : Object.keys(mrrRes.data.byCurrency).length
        ? Object.entries(mrrRes.data.byCurrency).map(([cur, v]) => money(v, cur)).join(" + ")
        : "None";
  const mrrNote = !mrrRes
    ? "Organizations could not be loaded."
    : !mrrRes.ok
      ? mrrRes.reason
      : !mrrRes.data.subscriptions
        ? "No active or past-due subscription in Stripe belongs to an organization here."
        : `${mrrRes.data.subscriptions} active or past-due subscription${mrrRes.data.subscriptions === 1 ? "" : "s"} in Stripe${mode ? ` (${mode} mode)` : ""}. List prices, before discounts and tax.${mrrRes.data.skippedItems ? ` ${mrrRes.data.skippedItems} item(s) without a fixed price left out.` : ""}`;

  const data: OverviewData = {
    range,
    ranges: RANGES,
    errors: [
      ...(!orgRes.ok ? [`Organizations could not be loaded: ${orgRes.reason}`] : []),
      ...(!dailyRes.ok ? [`Daily numbers could not be loaded: ${dailyRes.reason}`] : []),
    ],
    stripeMode: mode,
    todo: {
      attention: orgRes.ok ? attention : null,
      followUps,
      followUpsNote: crmRes.ok ? "Today or overdue" : crmRes.reason,
      tasks: tasksDue,
      tasksNote: tasksRes.ok ? "Today or overdue" : tasksRes.reason,
    },
    orgs: orgRes.ok ? { total: k.total, ...k.bySegment, suspended: k.suspended } : null,
    mrr: { value: mrrValue, note: mrrNote },
    conversion: {
      value: !orgRes.ok ? "?" : k.conversion.rate == null ? "None yet" : pct(k.conversion.converted, k.conversion.finished),
      note: orgRes.ok
        ? k.conversion.rate == null
          ? "No free trial has finished yet."
          : `${k.conversion.converted} of ${k.conversion.finished} finished trials now pay. All time.`
        : undefined,
    },
    revenue: !revenueRes
      ? { ok: false, reason: "Organizations could not be loaded." }
      : !revenueRes.ok
        ? { ok: false, reason: revenueRes.reason }
        : {
            ok: true,
            points: revenueRes.data.months.map((m) => ({ label: `${m.month}-01`, values: { paid: Math.round(m.cents / 100) } })),
            note: `Invoices${mode ? ` in ${mode} mode` : ""} of subscriptions that organizations here hold now, by the month they were paid (UTC). After discounts and tax, before Stripe fees and refunds.${revenueRes.data.otherCurrency ? ` ${revenueRes.data.otherCurrency} invoice(s) in other currencies left out.` : ""}`,
          },
    daily: dailyRes.ok
      ? {
          points,
          signups: t.signups,
          calls: t.calls,
          minutes: t.minutes,
          answered: t.answered,
          hangUps: t.hangUps,
          unfinished: t.unfinished,
          answeredShare: finishedCalls ? pct(t.answered, finishedCalls) : null,
          hangUpSeconds: HANG_UP_SECONDS,
        }
      : null,
    cohorts: orgRes.ok && rows.length ? cohorts(rows, 12, now).reverse() : [],
    newest: rows.slice(0, 6).map((r) => {
      const seg = segmentOf(r, now);
      return { id: r.organization_id, name: r.name, segment: seg, segmentLabel: SEGMENTS.find(([s]) => s === seg)?.[1] ?? seg, created: r.created_at };
    }),
  };
  return <OverviewView d={data} />;
}
