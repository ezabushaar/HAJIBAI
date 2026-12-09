import Link from "next/link";
import { BarChart, type Point } from "./bar-chart";
import { AdminIcon } from "./icons";
import { Badge, Card, Empty, Monogram, PageHeader, SplitBar, Stat, Tabs, num, tbody, td, th, thead, trHover, type Tone } from "./kit";

// Everything the overview shows, already counted. The page loads it; this only draws it, so the
// same view can be checked with sample numbers.
export type OverviewData = {
  range: number;
  ranges: readonly number[];
  errors: string[];
  stripeMode: string | null;
  todo: { attention: number | null; followUps: number | null; followUpsNote: string; tasks: number | null; tasksNote: string };
  orgs: null | { total: number; trial: number; paying: number; pilot: number; ended: number; suspended: number };
  mrr: { value: string; note: string };
  conversion: { value: string; note?: string };
  revenue: { ok: true; points: Point[]; note: string } | { ok: false; reason: string };
  daily:
    | null
    | {
        points: Point[];
        signups: number;
        calls: number;
        minutes: number;
        answered: number;
        hangUps: number;
        unfinished: number;
        answeredShare: string | null;
        hangUpSeconds: number;
      };
  cohorts: Array<{ week: string; signups: number; liveNow: number; payingNow: number }>;
  newest: Array<{ id: string; name: string; segment: string; segmentLabel: string; created: string }>;
};

const SEGMENT_TONE: Record<string, Tone> = { trial: "teal", paying: "success", pilot: "info", ended: "warning" };
const pctOf = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "0%");
const shortDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });

export function OverviewView({ d }: { d: OverviewData }) {
  const series = (key: string) => d.daily?.points.map((p) => p.values[key] ?? 0) ?? [];
  const todo = [
    { label: "Organizations need attention", value: d.todo.attention, hint: "Payment, trial, not live or quiet", href: "/admin/health", icon: "alert" as const },
    { label: "Follow-ups due", value: d.todo.followUps, hint: d.todo.followUpsNote, href: "/admin/crm", icon: "calendar" as const },
    { label: "Tasks due", value: d.todo.tasks, hint: d.todo.tasksNote, href: "/admin/crm", icon: "check" as const },
  ];
  return (
    <main className="space-y-8">
      <PageHeader
        title="Overview"
        description="Counted from the database and Stripe. Days are UTC."
        actions={<Tabs items={d.ranges.map((r) => ({ href: `/admin?range=${r}`, label: `${r} days`, on: r === d.range }))} />}
      />

      {d.errors.length ? (
        <div className="space-y-2">
          {d.errors.map((e) => (
            <p key={e} className="rounded-xl border border-danger/15 bg-danger-subtle px-4 py-3 text-[13px] text-danger-text">{e}</p>
          ))}
        </div>
      ) : null}

      {/* What needs a person today. */}
      <div className="grid gap-3 md:grid-cols-3">
        {todo.map((t) => {
          const busy = typeof t.value === "number" && t.value > 0;
          return (
            <Link
              key={t.label}
              href={t.href}
              className={`group flex items-center gap-4 rounded-2xl border px-4 py-3.5 transition-[border-color,box-shadow] hover:shadow-[0_2px_16px_-6px_rgba(11,16,21,0.12)] ${busy ? "border-warning/25 bg-gradient-to-br from-warning-subtle/70 to-white" : "border-neutral-200/80 bg-white"}`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${busy ? "bg-white text-warning-text ring-warning/25" : "bg-neutral-50 text-neutral-400 ring-neutral-200"}`}>
                <AdminIcon name={t.icon} className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className={`${num} text-[22px] font-semibold tracking-[-0.03em] text-carbon`}>{t.value ?? "?"}</span>
                  <span className="truncate text-[13px] font-medium text-carbon">{t.label}</span>
                </div>
                <div className="truncate text-[12px] text-neutral-500">{t.value == null ? "Not available" : t.hint}</div>
              </div>
              <AdminIcon name="arrow" className="h-4 w-4 text-neutral-300 transition-transform group-hover:translate-x-0.5 group-hover:text-neutral-500" />
            </Link>
          );
        })}
      </div>

      {/* The headline numbers. */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat size="lg" label="Monthly recurring revenue" icon="money" value={d.mrr.value} hint={d.mrr.note} />
        <Stat size="lg" label="Paying organizations" icon="orgs" value={d.orgs ? d.orgs.paying : "?"} hint={d.orgs ? `${d.orgs.total} organizations in all` : "Not available"} href="/admin/orgs?segment=paying" />
        <Stat size="lg" label="Trial to paid" icon="spark" value={d.conversion.value} hint={d.conversion.note} />
        <Stat
          size="lg"
          label={`Calls, last ${d.range} days`}
          icon="phone"
          value={d.daily ? d.daily.calls.toLocaleString("en-US") : "?"}
          hint={d.daily ? `${d.daily.minutes.toLocaleString("en-US")} minutes, ${d.daily.answeredShare ?? "none"} answered` : "Not available"}
          spark={series("answered").map((v, i) => v + (series("hang_ups")[i] ?? 0) + (series("unfinished")[i] ?? 0))}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Revenue by month" description="Paid Stripe invoices, USD, whole dollars" action={d.stripeMode && d.stripeMode !== "live" ? <Badge tone="warning">Test mode</Badge> : null}>
          {d.revenue.ok ? (
            <>
              <BarChart bare title="Revenue by month" by="month" unit="$" points={d.revenue.points} series={[{ key: "paid", name: "Paid", className: "fill-teal-500", swatch: "bg-teal-500" }]} />
              <p className="mt-3 text-[12px] leading-relaxed text-neutral-500">{d.revenue.note}</p>
            </>
          ) : (
            <Empty title="Revenue is not available" icon="money">{d.revenue.reason}</Empty>
          )}
        </Card>
        <Card title="Customers" description="Where every organization stands today" action={<Link href="/admin/orgs" className="font-medium text-teal-700 hover:text-teal-800">View all</Link>}>
          {d.orgs ? (
            <>
              <div className={`${num} text-[32px] font-semibold leading-none tracking-[-0.03em]`}>{d.orgs.total}</div>
              <div className="mt-1 text-[12px] text-neutral-500">organizations</div>
              <div className="mt-5">
                <SplitBar
                  parts={[
                    { label: "Paying", value: d.orgs.paying, className: "bg-success" },
                    { label: "On trial", value: d.orgs.trial, className: "bg-teal-400" },
                    { label: "Pilot", value: d.orgs.pilot, className: "bg-info" },
                    { label: "Ended", value: d.orgs.ended, className: "bg-warning" },
                  ]}
                />
              </div>
              <div className="mt-5 flex items-center justify-between rounded-xl bg-neutral-25 px-3 py-2.5 text-[13px] ring-1 ring-inset ring-neutral-100">
                <span className="text-neutral-600">Suspended</span>
                <Link href="/admin/orgs?state=suspended" className={`${num} font-medium text-carbon hover:underline`}>{d.orgs.suspended}</Link>
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-neutral-500">Paying means a Stripe subscription that is active, trialing or past due. Ended means a trial with no days or calls left, or a subscription that ended.</p>
            </>
          ) : (
            <Empty title="Organizations could not be loaded" icon="orgs" />
          )}
        </Card>
      </div>

      {d.daily ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Stat label="Signups" value={d.daily.signups} spark={series("signups")} tone="carbon" />
            <Stat label="Calls" value={d.daily.calls} hint={d.daily.unfinished ? `${d.daily.unfinished} with no recorded length` : undefined} />
            <Stat label="Minutes" value={d.daily.minutes.toLocaleString("en-US")} hint="Total call length, rounded up" spark={series("minutes")} tone="carbon" />
            <Stat label="Answered" value={d.daily.answered} hint={d.daily.answeredShare ? `${d.daily.answeredShare} of calls with a length` : undefined} spark={series("answered")} />
            <Stat label="Hang-ups" value={d.daily.hangUps} hint={`Calls shorter than ${d.daily.hangUpSeconds} seconds`} spark={series("hang_ups")} tone="warning" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Calls per day">
              <BarChart
                bare
                title="Calls per day"
                points={d.daily.points}
                series={[
                  { key: "answered", name: "Answered", className: "fill-teal-500", swatch: "bg-teal-500" },
                  { key: "hang_ups", name: "Hang-ups", className: "fill-warning", swatch: "bg-warning" },
                  { key: "unfinished", name: "No length", className: "fill-neutral-300", swatch: "bg-neutral-300" },
                ]}
              />
            </Card>
            <Card title="Signups per day">
              <BarChart bare title="Signups per day" points={d.daily.points} series={[{ key: "signups", name: "Signups", className: "fill-carbon", swatch: "bg-carbon" }]} />
            </Card>
          </div>
        </>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card
          flush
          title="Signups by week"
          description="Created each week, and how many are live and paying today. Only today's state is stored, so these are not the figures at the time."
        >
          {d.cohorts.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className={thead}>
                  <tr>
                    <th scope="col" className={th}>Week of</th>
                    <th scope="col" className={`${th} text-right`}>Signups</th>
                    <th scope="col" className={th}>Live now</th>
                    <th scope="col" className={th}>Paying now</th>
                  </tr>
                </thead>
                <tbody className={tbody}>
                  {d.cohorts.map((c) => (
                    <tr key={c.week} className={trHover}>
                      <td className={`${td} whitespace-nowrap text-neutral-600`}>{shortDate(c.week)}</td>
                      <td className={`${td} ${num} text-right font-medium`}>{c.signups}</td>
                      <td className={td}><Share part={c.liveNow} whole={c.signups} className="bg-teal-400" /></td>
                      <td className={td}><Share part={c.payingNow} whole={c.signups} className="bg-success" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No signups yet" icon="orgs" />
          )}
        </Card>
        <Card flush title="Newest organizations" action={<Link href="/admin/orgs" className="font-medium text-teal-700 hover:text-teal-800">View all</Link>}>
          {d.newest.length ? (
            <ul className={tbody}>
              {d.newest.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orgs/${o.id}`} className={`${trHover} flex items-center gap-3 px-5 py-3`}>
                    <Monogram name={o.name} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-medium text-carbon">{o.name}</div>
                      <div className="text-[12px] text-neutral-500">Joined {shortDate(o.created)}</div>
                    </div>
                    <Badge tone={SEGMENT_TONE[o.segment] ?? "neutral"}>{o.segmentLabel}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No organizations yet" icon="orgs" />
          )}
        </Card>
      </div>
    </main>
  );
}

function Share({ part, whole, className }: { part: number; whole: number; className: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-neutral-100">
        <div className={`h-full rounded-full ${className}`} style={{ width: whole ? `${(part / whole) * 100}%` : "0%" }} />
      </div>
      <span className={`${num} text-neutral-600`}>
        {part} <span className="text-neutral-400">({pctOf(part, whole)})</span>
      </span>
    </div>
  );
}
