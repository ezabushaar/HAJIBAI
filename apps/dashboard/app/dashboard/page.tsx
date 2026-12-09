import Link from "next/link";
import { callerName, endedText, lengthOf, when, type CallSummary } from "@/components/call-detail";
import { PageHeader } from "@/components/page";
import { btn, link, panel, pill } from "@/components/ui";
import { callStats, clock, parsePeriod, periodStart, PERIODS, type CallRow } from "@/lib/core/analytics";
import { formatPhone } from "@/lib/core/phone";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { integrationStatus } from "@/lib/server/env";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";

export default async function Overview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const period = parsePeriod((await searchParams).p);
  const since = periodStart(period);
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const [setup, msgs, recent, taken, gaps, latest] = await Promise.all([
    loadSetup(supabase),
    supabase.from("messages").select("id, urgency", { count: "exact" }).eq("status", "new"),
    supabase.from("calls").select("started_at, duration_seconds").gte("started_at", since).order("started_at", { ascending: false }).limit(2000),
    supabase.from("messages").select("id", { count: "exact", head: true }).gte("created_at", since),
    supabase.from("knowledge_gaps").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("calls").select("id, caller_e164, started_at, duration_seconds, ended_reason, summary").order("started_at", { ascending: false }).limit(5),
  ]);
  const stats = callStats((recent.data ?? []) as CallRow[]);
  const urgent = (msgs.data ?? []).filter((m) => m.urgency === "urgent").length;
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const answering = integrationStatus().voiceServiceLive;
  const published = !!setup.config?.published;
  const steps = Object.values(setup.steps);
  const remaining = steps.filter((done) => !done).length;
  const calls = (latest.data ?? []) as CallSummary[];
  const newCount = msgs.count ?? 0;

  return (
    <div className="space-y-8">
      <PageHeader title={<span dir="auto">{org.name}</span>}>
        {!published
          ? t("overview.draft")
          : answering
            ? setup.number
              ? t("overview.answeringOn", { number: ltr(formatPhone(setup.number)) })
              : t("overview.answering")
            : t("overview.notSwitchedOn")}
      </PageHeader>

      {remaining ? (
        <div className={`${panel} border-carbon p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold">{t("overview.finish")}</h2>
              <p className="mt-1 text-sm text-neutral-600">
                {remaining === 1 ? t("overview.stepsLeftOne") : t("overview.stepsLeftMany", { n: remaining })}
              </p>
            </div>
            <Link href="/onboarding" className={btn}>{t("overview.continue")}</Link>
          </div>
          <div
            className="mt-4 flex gap-1"
            role="progressbar"
            aria-label={t("overview.progress")}
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={steps.length - remaining}
          >
            {steps.map((done, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${done ? "bg-carbon" : "bg-neutral-200"}`} />)}
          </div>
        </div>
      ) : null}

      <section aria-label={t("overview.glance")} className={`${panel} grid divide-y divide-neutral-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0`}>
        <Glance href="/dashboard/messages" label={t("overview.newMessages")}>
          <span className="font-mono text-2xl font-medium tabular-nums">{newCount}</span>
          {urgent ? <span className={pill.danger}>{t("overview.urgentCount", { n: urgent })}</span> : null}
        </Glance>
        <Glance href="/dashboard/settings" label={t("nav.receptionist")}>
          {!published ? (
            <span className={pill.idle}>{t("common.draft")}</span>
          ) : answering ? (
            <span className={pill.live}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" />{t("common.live")}</span>
          ) : (
            <span className={pill.warning}>{t("common.approvedNotAnswering")}</span>
          )}
        </Glance>
        <Glance href="/dashboard/number" label={t("nav.number")}>
          {setup.number ? (
            <span className="font-mono text-lg font-medium tabular-nums">{ltr(formatPhone(setup.number))}</span>
          ) : (
            <span className="text-sm text-neutral-600">{t("overview.noNumber")}</span>
          )}
        </Glance>
      </section>

      <section aria-labelledby="calls-title" className={`${panel} p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="calls-title" className="font-semibold">{t("nav.calls")}</h2>
          <nav className="flex gap-1 rounded-md bg-neutral-100 p-1 text-sm" aria-label={t("overview.period")}>
            {PERIODS.map(([key, label]) => (
              <Link
                key={key}
                href={key === "7d" ? "/dashboard" : `/dashboard?p=${key}`}
                aria-current={key === period ? "page" : undefined}
                className={`rounded px-3 py-1 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                  key === period ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-carbon"
                }`}
              >
                {t.maybe(`period.${key}`) ?? label}
              </Link>
            ))}
          </nav>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          <Figure label={t("overview.total")} value={String(stats.total)} />
          <Figure label={t("overview.answered")} value={String(stats.answered)} />
          <Figure label={t("overview.hangUps")} value={String(stats.hangUps)} note={t("overview.hangUpsNote")} />
          <Figure label={t("overview.avgLength")} value={clock(stats.avgSeconds)} />
          <Figure label={t("overview.minutes")} value={String(stats.minutes)} />
          <Figure label={t("overview.taken")} value={String(taken.count ?? 0)} />
        </dl>
        {stats.total ? (
          <div className="mt-5">
            <div className="flex h-2 overflow-hidden rounded-full bg-neutral-200" role="img" aria-label={t("overview.bar", { answered: stats.answered, hangUps: stats.hangUps })}>
              <div className="bg-carbon" style={{ width: `${(stats.answered / stats.total) * 100}%` }} />
              <div className="bg-neutral-400" style={{ width: `${(stats.hangUps / stats.total) * 100}%` }} />
            </div>
            <div aria-hidden className="mt-2 flex gap-4 text-xs text-slate">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-carbon" />{t("overview.answered")}</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-neutral-400" />{t("overview.hangUps")}</span>
            </div>
          </div>
        ) : (
          <p className="mt-5 text-sm text-neutral-600">{t("overview.noCallsPeriod")}</p>
        )}
        {gaps.count ? (
          <p className="mt-5 border-t border-neutral-200 pt-4 text-sm">
            {gaps.count === 1 ? t("overview.gapsOne") : t("overview.gapsMany", { n: gaps.count })}{" "}
            <Link href="/dashboard/knowledge" className={link}>{t("overview.answerThem")}</Link>
          </p>
        ) : null}
      </section>

      <section aria-labelledby="latest-title">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="latest-title" className="font-semibold">{t("overview.latest")}</h2>
          {calls.length ? <Link href="/dashboard/calls" className={`${link} text-sm`}>{t("calls.all")}</Link> : null}
        </div>
        {calls.length ? (
          <ul className={`${panel} divide-y divide-neutral-200`}>
            {calls.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/dashboard/calls?id=${c.id}`}
                  className="flex items-start gap-4 px-4 py-3 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600"
                >
                  <span className="w-36 shrink-0">
                    <span className={`block text-sm font-medium ${c.caller_e164 ? "font-mono tabular-nums" : ""}`}>{callerName(c, t)}</span>
                    <time dateTime={c.started_at} className="block text-xs text-slate">{when(c.started_at, locale)}</time>
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-neutral-700" dir="auto">
                    {c.summary ?? endedText(c.ended_reason, t) ?? t("call.noSummary")}
                  </span>
                  <span className="hidden shrink-0 font-mono text-xs tabular-nums text-slate sm:block">{lengthOf(c.duration_seconds, t)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-sm text-neutral-600">
            {t("overview.noCallsYet")}{" "}
            {setup.number ? t("overview.callToHear", { number: ltr(formatPhone(setup.number)) }) : t("overview.chooseNumber")}
          </p>
        )}
      </section>
    </div>
  );
}

function Glance({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block p-4 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600">
      <div className="text-xs text-slate">{label}</div>
      <div className="mt-1.5 flex min-h-8 flex-wrap items-center gap-2">{children}</div>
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
