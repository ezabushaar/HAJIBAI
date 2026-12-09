import type { Metadata } from "next";
import Link from "next/link";
import { BarChart } from "@/components/admin/bar-chart";
import { Notice } from "@/components/notice";
import { link, mono, overline, panel } from "@/components/ui";
import { dailyTotals, HANG_UP_SECONDS, kpis, money, num, parseRange, RANGES, SEGMENTS, segmentOf } from "@/lib/core/admin";
import { cohorts, dueState, healthFlags } from "@/lib/core/admin-tools";
import { loadDaily, loadMrr, loadRevenue, loadOrgRows, requirePlatformAdmin, stripeMode } from "@/lib/server/admin";
import { loadCrmAccounts, loadOpenTasks } from "@/lib/server/admin-tools";

export const metadata: Metadata = { title: "Platform admin" };
export const dynamic = "force-dynamic";

const pct = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`;

function Kpi({ label, value, note, href }: { label: string; value: React.ReactNode; note?: React.ReactNode; href?: string }) {
  const body = (
    <>
      <div className={overline}>{label}</div>
      <div className={`${mono} mt-1 text-2xl font-semibold`}>{value}</div>
      {note ? <div className="mt-1 text-xs text-neutral-600">{note}</div> : null}
    </>
  );
  return href ? (
    <Link href={href} className={`${panel} block p-4 hover:border-neutral-400`}>{body}</Link>
  ) : (
    <div className={`${panel} p-4`}>{body}</div>
  );
}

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

  return (
    <main className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="mt-1 text-sm text-neutral-600">Counted from the database and Stripe. Days are UTC.</p>
        </div>
        <nav aria-label="Period" className="flex gap-1 text-sm">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/admin?range=${r}`}
              aria-current={r === range ? "page" : undefined}
              className={`rounded-md border px-3 py-1.5 ${r === range ? "border-carbon bg-carbon text-white" : "border-neutral-300 bg-white hover:bg-neutral-50"}`}
            >
              {r} days
            </Link>
          ))}
        </nav>
      </div>

      {!orgRes.ok ? <Notice tone="bad">Organizations could not be loaded: {orgRes.reason}</Notice> : null}
      {!dailyRes.ok ? <Notice tone="bad">Daily numbers could not be loaded: {dailyRes.reason}</Notice> : null}

      <section aria-labelledby="todo-h">
        <h2 id="todo-h" className="text-lg font-semibold">To do</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Kpi label="Need attention" value={orgRes.ok ? attention : "Not available"} note="Payment, trial, not live or quiet" href="/admin/health" />
          <Kpi label="Follow-ups due" value={followUps ?? "Not available"} note={crmRes.ok ? "Today or overdue" : crmRes.reason} href="/admin/crm" />
          <Kpi label="Tasks due" value={tasksDue ?? "Not available"} note={tasksRes.ok ? "Today or overdue" : tasksRes.reason} href="/admin/crm" />
        </div>
      </section>

      <section aria-labelledby="orgs-h">
        <h2 id="orgs-h" className="text-lg font-semibold">Organizations</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Kpi label="All" value={orgRes.ok ? k.total : "Not available"} href="/admin/orgs" />
          {SEGMENTS.map(([seg, name]) => (
            <Kpi key={seg} label={name} value={orgRes.ok ? k.bySegment[seg] : "Not available"} href={`/admin/orgs?segment=${seg}`} />
          ))}
          <Kpi label="Suspended" value={orgRes.ok ? k.suspended : "Not available"} href="/admin/orgs?state=suspended" />
        </div>
        <p className="mt-2 text-xs text-neutral-600">
          Paying means a Stripe subscription that is active, trialing or past due. Ended means a trial with no days or calls left, or a subscription that ended.
        </p>
      </section>

      <section aria-labelledby="money-h">
        <h2 id="money-h" className="text-lg font-semibold">Revenue and conversion</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Kpi label="MRR" value={mrrValue} note={mrrNote} />
          <Kpi
            label="Trial to paid"
            value={!orgRes.ok ? "Not available" : k.conversion.rate == null ? "No finished trials yet" : pct(k.conversion.converted, k.conversion.finished)}
            note={
              orgRes.ok
                ? `${k.conversion.converted} of ${k.conversion.finished} organizations whose free trial is over now pay. Trials still running are not counted. All time.`
                : undefined
            }
          />
        </div>
        <div className={`${panel} mt-3 p-4`}>
          {!revenueRes ? (
            <p className="text-sm text-neutral-600">Revenue by month is not available: organizations could not be loaded.</p>
          ) : !revenueRes.ok ? (
            <p className="text-sm text-neutral-600">Revenue by month is not available. {revenueRes.reason}</p>
          ) : (
            <>
              <BarChart
                title="Revenue by month (USD, whole dollars)"
                by="month"
                unit="$"
                points={revenueRes.data.months.map((m) => ({ label: `${m.month}-01`, values: { paid: Math.round(m.cents / 100) } }))}
                series={[{ key: "paid", name: "Paid", className: "fill-teal-600", swatch: "bg-teal-600" }]}
              />
              <p className="mt-2 text-xs text-neutral-600">
                Paid Stripe invoices{mode ? ` (${mode} mode)` : ""} of subscriptions that organizations here hold now, by the month they were paid (UTC). After discounts and tax, before Stripe fees and refunds.
                {revenueRes.data.otherCurrency ? ` ${revenueRes.data.otherCurrency} invoice(s) in other currencies left out.` : ""}
              </p>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="usage-h">
        <h2 id="usage-h" className="text-lg font-semibold">Last {range} days</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi label="Signups" value={dailyRes.ok ? t.signups : "Not available"} />
          <Kpi label="Calls" value={dailyRes.ok ? t.calls : "Not available"} note={dailyRes.ok && t.unfinished ? `${t.unfinished} with no recorded length` : undefined} />
          <Kpi label="Minutes" value={dailyRes.ok ? t.minutes : "Not available"} note="Total call length, rounded up" />
          <Kpi
            label="Answered"
            value={dailyRes.ok ? t.answered : "Not available"}
            note={dailyRes.ok && finishedCalls ? `${pct(t.answered, finishedCalls)} of calls with a length` : undefined}
          />
          <Kpi
            label="Hang-ups"
            value={dailyRes.ok ? t.hangUps : "Not available"}
            note={`Calls shorter than ${HANG_UP_SECONDS} seconds`}
          />
        </div>
        {dailyRes.ok ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className={`${panel} p-4`}>
              <BarChart title="Signups per day" points={points} series={[{ key: "signups", name: "Signups", className: "fill-carbon", swatch: "bg-carbon" }]} />
            </div>
            <div className={`${panel} p-4`}>
              <BarChart
                title="Calls per day"
                points={points}
                series={[
                  { key: "answered", name: "Answered", className: "fill-teal-600", swatch: "bg-teal-600" },
                  { key: "hang_ups", name: "Hang-ups", className: "fill-warning", swatch: "bg-warning" },
                  { key: "unfinished", name: "No length", className: "fill-neutral-400", swatch: "bg-neutral-400" },
                ]}
              />
            </div>
            <div className={`${panel} p-4 lg:col-span-2`}>
              <BarChart title="Call minutes per day" points={points} series={[{ key: "minutes", name: "Minutes", className: "fill-graphite", swatch: "bg-graphite" }]} />
            </div>
          </div>
        ) : null}
      </section>

      {orgRes.ok && rows.length ? (
        <section aria-labelledby="cohort-h">
          <h2 id="cohort-h" className="text-lg font-semibold">Signups by week</h2>
          <p className="mt-1 text-sm text-neutral-600">
            Organizations created each week (weeks start Monday, UTC), and how many of them are live and paying today. Only today&apos;s state is stored, so these are not the figures at the time.
          </p>
          <div className={`${panel} mt-3 overflow-x-auto`}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-cloud text-xs text-slate">
                <tr>
                  {["Week of", "Signups", "Live now", "Paying now"].map((h) => <th key={h} scope="col" className="p-3 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {cohorts(rows, 12, now).reverse().map((c) => (
                  <tr key={c.week}>
                    <td className="p-3 whitespace-nowrap">{new Date(`${c.week}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className={`${mono} p-3`}>{c.signups}</td>
                    <td className={`${mono} p-3`}>{c.signups ? `${c.liveNow} (${Math.round((c.liveNow / c.signups) * 100)}%)` : "0"}</td>
                    <td className={`${mono} p-3`}>{c.signups ? `${c.payingNow} (${Math.round((c.payingNow / c.signups) * 100)}%)` : "0"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {orgRes.ok && rows.length ? (
        <section aria-labelledby="new-h">
          <h2 id="new-h" className="text-lg font-semibold">Newest organizations</h2>
          <ul className={`${panel} mt-3 divide-y divide-neutral-200 text-sm`}>
            {rows.slice(0, 5).map((r) => (
              <li key={r.organization_id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <Link className={link} href={`/admin/orgs/${r.organization_id}`}>{r.name}</Link>
                <span className="text-neutral-600">
                  {SEGMENTS.find(([s]) => s === segmentOf(r, now))?.[1]}, created {new Date(r.created_at).toLocaleDateString("en-US", { timeZone: "UTC" })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
