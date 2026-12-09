import Link from "next/link";
import { btn, link, panel } from "@/components/ui";
import { callStats, clock, parsePeriod, periodStart, PERIODS, type CallRow } from "@/lib/core/analytics";
import { formatPhone } from "@/lib/core/phone";
import { integrationStatus } from "@/lib/server/env";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";

export default async function Overview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const period = parsePeriod((await searchParams).p);
  const since = periodStart(period);
  const { supabase } = await requireOrg();
  const [setup, msgs, calls, recent, taken, gaps] = await Promise.all([
    loadSetup(supabase),
    supabase.from("messages").select("id, urgency", { count: "exact" }).eq("status", "new"),
    supabase.from("calls").select("id", { count: "exact", head: true }),
    supabase.from("calls").select("started_at, duration_seconds").gte("started_at", since).order("started_at", { ascending: false }).limit(2000),
    supabase.from("messages").select("id", { count: "exact", head: true }).gte("created_at", since),
    supabase.from("knowledge_gaps").select("id", { count: "exact", head: true }).eq("status", "open"),
  ]);
  const stats = callStats((recent.data ?? []) as CallRow[]);
  const urgent = (msgs.data ?? []).filter((m) => m.urgency === "urgent").length;
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const answering = integrationStatus().voiceServiceLive;
  const published = !!setup.config?.published;
  const remaining = Object.values(setup.steps).filter((done) => !done).length;
  return (
    <div className="space-y-6">
      {remaining ? (
        <div className={`${panel} flex flex-wrap items-center justify-between gap-4 border-carbon p-5`}>
          <div>
            <h1 className="font-semibold">Setup is not finished</h1>
            <p className="mt-1 text-sm text-neutral-600">
              {remaining === 1 ? "One step is left" : `${remaining} steps are left`} before callers can reach your receptionist.
            </p>
          </div>
          <Link href="/onboarding" className={btn}>Continue setup</Link>
        </div>
      ) : null}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="New messages" value={String(msgs.count ?? 0)} note={urgent ? `${urgent} urgent` : "none urgent"} href="/dashboard/messages" />
        <Stat label="Calls answered" value={String(calls.count ?? 0)} note="all time" href="/dashboard/calls" />
        <Stat
          label="Receptionist"
          value={!published ? "Draft" : answering ? "Live" : "Approved"}
          note={!published ? "callers hear nothing yet" : answering ? "callers hear the approved version" : "phone service not switched on yet"}
          href="/dashboard/settings"
        />
        <Stat
          label="Phone number"
          value={setup.number ? formatPhone(setup.number) : "None yet"}
          note={setup.number ? "your receptionist line" : "choose one to take calls"}
          href="/dashboard/number"
          small
        />
      </section>
      <section className={`${panel} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Calls</h2>
          <nav className="flex gap-1 rounded-md bg-neutral-100 p-1 text-sm" aria-label="Period">
            {PERIODS.map(([key, label]) => (
              <Link
                key={key}
                href={key === "7d" ? "/dashboard" : `/dashboard?p=${key}`}
                aria-current={key === period ? "page" : undefined}
                className={`rounded px-3 py-1 ${key === period ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-carbon"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Figure label="Total calls" value={String(stats.total)} />
          <Figure label="Answered" value={String(stats.answered)} />
          <Figure label="Hang-ups" value={String(stats.hangUps)} note="under 15 seconds" />
          <Figure label="Avg. length" value={clock(stats.avgSeconds)} />
          <Figure label="Minutes" value={String(stats.minutes)} />
          <Figure label="Messages taken" value={String(taken.count ?? 0)} />
        </dl>
        {stats.total ? (
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-neutral-200" role="img" aria-label={`${stats.answered} answered, ${stats.hangUps} hang-ups`}>
            <div className="bg-carbon" style={{ width: `${(stats.answered / stats.total) * 100}%` }} />
            <div className="bg-neutral-400" style={{ width: `${(stats.hangUps / stats.total) * 100}%` }} />
          </div>
        ) : (
          <p className="mt-4 text-sm text-neutral-600">No calls in this period.</p>
        )}
        {gaps.count ? (
          <p className="mt-4 text-sm">
            Callers asked {gaps.count} {gaps.count === 1 ? "question" : "questions"} the receptionist could not answer.{" "}
            <Link href="/dashboard/knowledge" className={link}>Answer them</Link>
          </p>
        ) : null}
      </section>
      {setup.number ? (
        <p className="text-sm text-neutral-600">
          {answering
            ? `Callers reach Hajib on ${formatPhone(setup.number)}. To keep your current number, forward it to this line.`
            : `Your number is ${formatPhone(setup.number)}. Calls to it are not answered yet, because the phone service is not switched on.`}{" "}
          <Link href="/dashboard/number" className={link}>Phone number details</Link>
        </p>
      ) : null}
    </div>
  );
}

function Stat({ label, value, note, href, small }: { label: string; value: string; note: string; href: string; small?: boolean }) {
  return (
    <Link href={href} className={`${panel} block p-4 hover:border-neutral-400`}>
      <div className="text-xs text-slate">{label}</div>
      <div className={`mt-1 tracking-[-0.02em] ${/^[\d(+]/.test(value) ? "font-mono font-medium tabular-nums" : "font-semibold"} ${small ? "text-lg leading-9" : "text-3xl"}`}>{value}</div>
      <div className="text-xs text-slate">{note}</div>
    </Link>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-xs text-slate">{label}</dt>
      <dd className="mt-1 font-mono text-2xl font-medium tabular-nums tracking-[-0.02em]">{value}</dd>
      {note ? <dd className="text-xs text-slate">{note}</dd> : null}
    </div>
  );
}
