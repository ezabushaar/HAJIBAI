import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { endedText, lengthOf, when, type CallSummary } from "@/components/call-detail";
import { LiveCall } from "@/components/live-call";
import { TestCall } from "@/components/test-call";
import { btnQuiet, guide as guideCard, btn, caption, link, panel, pill, segment, segmentItem, tile, tileGrey, tileSoft } from "@/components/ui";
import { callBuckets, callsByHour, HANG_UP_SECONDS, callStats, clock, parsePeriod, periodStart, PERIODS, smoothPath, type CallRow } from "@/lib/core/analytics";
import { callbackScore, healthScore, money, revenueEstimate } from "@/lib/core/insights";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, ltr, type Locale, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { integrationStatus } from "@/lib/server/env";
import { loadSetup } from "@/lib/setup";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { UsageNotice } from "@/components/usage";
import { loadUsage } from "@/lib/usage";
import { callsToCheck } from "@/lib/server/review";
import { Doorway } from "@/components/doorway";
import { loadReceptionistStatus } from "@/lib/server/receptionist-status";

const BARS = [6, 10, 8, 14, 11, 18, 24, 16, 28, 22, 32, 20, 26, 14, 20, 12, 16, 9, 12, 7];

function greeting(timeZone: string): MessageKey {
  let hour = new Date().getUTCHours();
  try {
    hour = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone })) % 24;
  } catch {}
  return hour < 5 ? "home.evening" : hour < 12 ? "home.morning" : hour < 17 ? "home.afternoon" : "home.evening";
}

export default async function Home({ searchParams }: { searchParams: Promise<{ p?: string; status?: string }> }) {
  const sp = await searchParams;
  const period = parsePeriod(sp.p);
  const showStatus = sp.status === "1";
  const since = periodStart(period);
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const toCheck = await callsToCheck(supabase, 50);
  const [setup, todo, recent, taken, gaps, latest, usage] = await Promise.all([
    loadSetup(supabase),
    supabase
      .from("messages")
      .select("id, caller_name, callback_phone, body, urgency, created_at", { count: "exact" })
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(4),
    supabase.from("calls").select("started_at, duration_seconds").gte("started_at", since).order("started_at", { ascending: false }).limit(2000),
    supabase.from("messages").select("id", { count: "exact", head: true }).gte("created_at", since),
    supabase.from("knowledge_gaps").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("calls").select("id, caller_e164, started_at, duration_seconds, ended_reason, summary").order("started_at", { ascending: false }).limit(6),
    loadUsage(supabase, org.id),
  ]);
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [extras, leadCalls, recentMsgs, hoursCount, approvedCount, reasonsCount, liveCalls, recipients, rs] = await Promise.all([
    supabase.from("receptionist_configs").select("job_value_cents, close_rate, live_listen, about").maybeSingle(),
    supabase.from("calls").select("id", { count: "exact", head: true }).gte("started_at", since).contains("tags", ["new_lead"]),
    supabase.from("messages").select("created_at, done_at, status").gte("created_at", monthAgo).limit(1000),
    supabase.from("hours_windows").select("id", { count: "exact", head: true }),
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", true),
    supabase.from("call_reasons").select("id", { count: "exact", head: true }),
    supabase
      .from("calls")
      .select("id, caller_e164, started_at")
      .is("duration_seconds", null)
      .gte("started_at", new Date(Date.now() - 90 * 60_000).toISOString())
      .order("started_at", { ascending: false })
      .limit(5),
    supabase.from("notification_recipients").select("id", { count: "exact", head: true }).eq("enabled", true),
    loadReceptionistStatus(supabase, setup),
  ]);
  const rows = (recent.data ?? []) as CallRow[];
  const stats = callStats(rows);
  const timeZone = setup.config?.timezone || "UTC";
  const buckets = callBuckets(rows, period, Date.now(), timeZone, dateLocale(locale));
  const peak = Math.max(1, ...buckets.map((b) => b.count));
  const status = integrationStatus();
  const answering = rs.state === "live";
  const timeOf = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString(dateLocale(locale), { hour: "numeric", minute: "2-digit", timeZone }) : "");
  const stateLine = t(`home.state.${rs.state}` as MessageKey);
  const subLine =
    rs.state === "live"
      ? t("home.state.confirmed", { time: timeOf(rs.confirmedAt) })
      : rs.state === "unknown"
        ? rs.lastConfirmedAt ? t("home.state.lastConfirmed", { time: timeOf(rs.lastConfirmedAt) }) : t("home.state.unknownSub")
        : t(`home.state.${rs.state}Sub` as MessageKey);
  const canTest = status.webTestCalls && setup.steps.basics;
  const published = !!setup.config?.published;
  const calls = (latest.data ?? []) as CallSummary[];
  const numbers = [...new Set(calls.map((c) => c.caller_e164).filter(Boolean))] as string[];
  const { data: known } = numbers.length ? await supabase.from("callers").select("e164, name").in("e164", numbers) : { data: [] };
  const names = new Map((known ?? []).filter((k) => k.name).map((k) => [k.e164 as string, k.name as string]));
  const messages = todo.data ?? [];
  const x = extras.data;
  const leads = leadCalls.count ?? 0;
  const estimate = revenueEstimate(leads, x?.job_value_cents ?? 0, x?.close_rate ?? 0);
  const callbacks = callbackScore(recentMsgs.data ?? []);
  const health = healthScore({
    greeting: !!setup.config?.greeting,
    published: !!setup.config?.published,
    hours: hoursCount.count ?? 0,
    approvedKnowledge: approvedCount.count ?? 0,
    openGaps: gaps.count ?? 0,
    callReasons: reasonsCount.count ?? 0,
    about: !!x?.about,
    overdue: callbacks.overdue,
    hangUpShare: stats.total >= 10 ? stats.hangUps / stats.total : null,
  });
  const live = x?.live_listen ? (liveCalls.data ?? []) : [];
  const periodName = t.maybe(`period.${period}`) ?? PERIODS.find(([k]) => k === period)?.[1] ?? "7 days";
  const leadsText = (n: number) => t(n === 1 ? "home.leads.one" : "home.leads.other", { n });
  const fixText = (i: { key: string; fix: string; count?: number }) =>
    (i.count != null ? t.maybe(`health.fix.${i.key}.${i.count === 1 ? "one" : "other"}`, { n: i.count }) : t.maybe(`health.fix.${i.key}`)) ?? i.fix;
  const newCount = todo.count ?? 0;
  // What the owner should do now, most costly first. Each row links to the page that fixes it.
  const needs: Array<{ key: string; text: string; href: string; action: string; tone: "danger" | "warning" | "info" }> = [];
  if (published && (hoursCount.count ?? 0) === 0)
    needs.push({ key: "hours", text: t("needs.hours"), href: "/dashboard/settings/hours", action: t("needs.hoursAction"), tone: "danger" });
  if (published && !recipients.error && (recipients.count ?? 0) === 0)
    needs.push({ key: "notify", text: t("needs.notify"), href: "/dashboard/settings/notifications", action: t("needs.notifyAction"), tone: "danger" });
  if (newCount)
    needs.push({ key: "callbacks", text: t(newCount === 1 ? "needs.callbacks.one" : "needs.callbacks.other", { n: newCount }), href: "/dashboard/messages", action: t("needs.callbacksAction"), tone: "info" });
  if (toCheck.size)
    needs.push({ key: "check", text: t(toCheck.size === 1 ? "needs.check.one" : "needs.check.other", { n: toCheck.size }), href: "/dashboard/calls?check=1", action: t("needs.checkAction"), tone: "warning" });
  if (gaps.count)
    needs.push({ key: "gaps", text: t(gaps.count === 1 ? "needs.gaps.one" : "needs.gaps.other", { n: gaps.count }), href: "/dashboard/knowledge", action: t("needs.gapsAction"), tone: "warning" });

  const steps = [
    { done: setup.steps.basics, label: t("home.step.basics"), href: "/onboarding" },
    { done: setup.steps.plan, label: t("home.step.plan"), href: "/dashboard/billing" },
    { done: setup.steps.number, label: t("home.step.number"), href: "/dashboard/number" },
    { done: setup.steps.live, label: t("home.step.live"), href: "/dashboard/settings" },
  ];
  const hours = callsByHour(rows, timeZone);
  // Business hours only on the chart (first to last hour with a call, at least 8 AM to 6 PM).
  const busy = hours.map((n, h) => (n ? h : -1)).filter((h) => h >= 0);
  const fromHour = Math.min(8, ...busy);
  const toHour = Math.max(18, ...busy);
  const shown = hours.slice(fromHour, toHour + 1);
  const hourPeak = Math.max(1, ...shown);
  const hourPoints: Array<[number, number]> = shown.map((n, i) => [(i / Math.max(1, shown.length - 1)) * 300, 110 - (n / hourPeak) * 95]);
  const hourLine = smoothPath(hourPoints);
  const hourLabel = (h: number) => new Date(Date.UTC(2026, 0, 1, h)).toLocaleTimeString(dateLocale(locale), { hour: "numeric", timeZone: "UTC" });
  const spark = (values: number[], height = 34) => {
    const top = Math.max(1, ...values);
    return smoothPath(values.map((v, i) => [(i / Math.max(1, values.length - 1)) * 250, height - 4 - (v / top) * (height - 10)]));
  };
  const counts = buckets.map((b) => b.count);
  // Answered calls per slot, from the same rows: a call that lasted past the hang-up threshold.
  const answeredCounts = callBuckets(rows.filter((r) => (r.duration_seconds ?? 0) >= HANG_UP_SECONDS), period, Date.now(), timeZone, dateLocale(locale)).map((b) => b.count);
  const answeredShare = stats.total ? Math.round((stats.answered / stats.total) * 100) : null;
  const peakIndex = counts.indexOf(Math.max(...counts));
  const remaining = steps.filter((s) => !s.done).length;
  const next = steps.find((s) => !s.done);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[1.875rem] font-medium leading-tight tracking-[-0.035em] sm:text-[2.25rem]">{t(greeting(timeZone))}</h1>
        <p className="mt-1 text-[15px] text-neutral-600" dir="auto">{t("home.howDoing", { org: org.name })}</p>
      </div>

      <UsageNotice usage={usage} locale={locale} />

      {calls.length === 1 && Date.now() - Date.parse(calls[0].started_at) < 48 * 3600_000 ? (
        <section aria-label={t("moment.firstTitle")} className="flex flex-wrap items-center gap-4 rounded-2xl bg-mint p-5">
          <span className="hj-halo-once flex h-14 w-14 shrink-0 items-end justify-center rounded-2xl bg-white pb-1.5"><Doorway size={30} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-semibold text-ink">{t("moment.firstTitle")}</span>
            <span className="block text-[15px] text-mint-ink">{t("moment.firstBody")}</span>
          </span>
          <Link href={`/dashboard/calls?id=${calls[0].id}`} className={btnQuiet}>{t("moment.firstOpen")}</Link>
        </section>
      ) : null}

      {showStatus ? <StatusSheet rs={rs} number={setup.number ?? null} locale={locale} t={t} back={sp.p ? `/dashboard?p=${sp.p}` : "/dashboard"} /> : null}

      {/* The one dark card: is the line answering, and how to hear it. */}
      <section id="test-call" aria-label={t("home.yourReceptionist")} className="relative scroll-mt-6 overflow-hidden rounded-3xl bg-ink p-5 text-white sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -end-16 -top-24 h-72 w-72 rounded-full border border-white/5" />
        <div aria-hidden className="pointer-events-none absolute -end-4 -top-12 h-48 w-48 rounded-full border border-white/5" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${rs.state === "unknown" ? "border border-dashed border-white/30" : "bg-white/5"}`}>
                <Doorway size={22} fill={rs.state === "live" ? "#00B89C" : "#7D8F8C"} bar="#0A1A1F" />
              </span>
              <span className="min-w-0">
                <span className="block text-[17px] font-semibold">{stateLine}</span>
                <span className="block text-sm text-white/60">{subLine}{rs.applying ? ` · ${t("home.state.applying")}` : ""}</span>
              </span>
            </div>
            <div dir="ltr" className="mt-3 text-start text-[2rem] font-semibold tabular-nums tracking-[-0.035em] sm:text-[2.5rem]">
              {setup.number ? formatPhone(setup.number) : <span dir={locale === "ar" ? "rtl" : "ltr"} className="font-sans">{t("home.noNumber")}</span>}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {canTest ? <TestCall tone="dark" locale={locale} /> : null}
              {setup.number && published ? (
                <a
                  href={`tel:${setup.number}`}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-medium text-carbon transition-transform hover:bg-neutral-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
                >
                  <PhoneGlyph />
                  {t("home.callToTest")}
                </a>
              ) : next && !canTest ? (
                <Link
                  href={next.href}
                  className="inline-flex h-11 items-center rounded-xl bg-teal-500 px-4 text-sm font-medium text-carbon hover:bg-teal-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
                >
                  {next.label}
                </Link>
              ) : null}
              <Link
                href="/dashboard/settings"
                className="inline-flex h-11 items-center rounded-xl border border-white/20 px-4 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
              >
                {t("home.editGreeting")}
              </Link>
              <Link
                href={`/dashboard?status=1${sp.p ? `&p=${sp.p}` : ""}`}
                scroll={false}
                className="inline-flex h-11 items-center rounded-xl px-3 text-sm font-medium text-teal-300 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
              >
                {t("status.details")}
              </Link>
            </div>
          </div>
          <div aria-hidden dir="ltr" className="flex h-14 items-center gap-[4px]">
            {BARS.map((h, i) => (
              <span
                key={i}
                className={`w-[4px] rounded-full ${answering ? "bg-teal-400/70" : "bg-white/20"}`}
                style={{ height: `${h * 1.6}px`, animationDelay: `${(i % 7) * -0.2}s` }}
              />
            ))}
          </div>
        </div>
      </section>

      {live.length ? (
        <section aria-labelledby="live-title" className={`${panel} border-teal-200 p-5`}>
          <h2 id="live-title" className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.015em]">
            <span aria-hidden className="hj-pulse h-2.5 w-2.5 rounded-full bg-teal-500" />
            {t("home.live.title")}
          </h2>
          <ul className="mt-3 space-y-3">
            {live.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <Avatar name={c.caller_e164 ? names.get(c.caller_e164) : undefined} seed={c.caller_e164} size="sm" />
                  <span className="text-sm font-medium" dir="auto">{c.caller_e164 ? names.get(c.caller_e164) ?? ltr(formatPhone(c.caller_e164)) : t("common.unknownCaller")}</span>
                  <span className="text-xs text-slate">{t("home.live.since", { time: new Date(c.started_at).toLocaleTimeString(dateLocale(locale), { hour: "numeric", minute: "2-digit", timeZone }) })}</span>
                </span>
                <LiveCall callId={c.id} canTakeOver={canManage(org.role)} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}


      {remaining ? (
        <section aria-labelledby="setup-title" className={`${panel} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="setup-title" className="text-[17px] font-semibold tracking-[-0.015em]">{t("overview.finish")}</h2>
              <p className="mt-0.5 text-sm text-neutral-600">
                {remaining === 1
                  ? t("home.progressOne", { done: steps.length - remaining, total: steps.length })
                  : t("home.progressMany", { done: steps.length - remaining, total: steps.length, n: remaining })}
              </p>
            </div>
          </div>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.label}>
                <Link
                  href={s.href}
                  className={`flex h-full items-center gap-3 rounded-lg border p-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                    s.done ? "border-transparent bg-neutral-50 text-neutral-500" : s === next ? "border-carbon bg-white font-medium" : "border-neutral-200 bg-white hover:border-neutral-300"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      s.done ? "bg-teal-500 text-carbon" : s === next ? "bg-carbon text-white" : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {s.done ? <CheckGlyph /> : i + 1}
                  </span>
                  <span className={s.done ? "line-through decoration-neutral-300" : ""}>{s.label}</span>
                  <span className="sr-only">{s.done ? t("home.done") : ""}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="todo-title">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-2">
              <h2 id="todo-title" className="text-xl font-medium tracking-[-0.02em]">{t("home.f.waitingForYou")}</h2>
              {newCount ? <Link href="/dashboard/messages" className="text-sm font-medium text-teal-700 hover:underline">{t("home.seeAll")}</Link> : null}
            </div>
            {messages.length ? (
              <ul className="divide-y divide-line">
                {messages.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-3">
                    <Avatar name={m.caller_name} seed={m.callback_phone ?? m.id} />
                    <Link href={`/dashboard/messages?id=${m.id}`} className="min-w-0 flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-teal-600">
                      <span className="block truncate font-medium" dir="auto">{m.caller_name || t("common.unknownCaller")}</span>
                      <span className="line-clamp-2 text-[15px] text-neutral-600" dir="auto">{m.body}</span>
                    </Link>
                    <time dateTime={m.created_at} className="hidden shrink-0 text-[15px] text-neutral-600 sm:block">{when(m.created_at, locale)}</time>
                    {m.urgency === "urgent" ? <span className={`${pill.danger} hidden sm:inline-flex`}>{t("common.urgent")}</span> : null}
                    <span aria-hidden className="text-neutral-400 rtl:-scale-x-100">›</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-4 py-5">
                <span className="hj-halo-once flex h-14 w-14 shrink-0 items-end justify-center rounded-2xl bg-mint pb-1.5"><Doorway size={30} /></span>
                <span>
                  <span className="block text-[16px] font-semibold text-ink">{calls.length ? t("moment.caughtUp") : t("moment.newTitle")}</span>
                  <span className="block text-[15px] text-neutral-600">{calls.length ? t("home.caughtUp") : setup.number ? t("moment.newBody", { number: ltr(formatPhone(setup.number)) }) : t("moment.newNoNumber")}</span>
                </span>
              </div>
            )}
          </section>
      {/* Today, in one line instead of tiles. */}
      <p className="text-[15px] text-neutral-600">
        <span className="font-medium text-ink">{t("home.today")}</span>{" "}
        {t("home.todayLine", { calls: stats.total, period: periodName, answered: answeredShare == null ? "–" : `${answeredShare}%`, waiting: newCount, avg: clock(stats.avgSeconds) })}
      </p>
      {/* One suggestion at a time (sand), the rest a tap away. */}
      {needs.length ? (
        <section aria-labelledby="needs-title" className={`${guideCard} flex flex-col gap-3`}>
          <h2 id="needs-title" className="sr-only">{t("needs.title")}</h2>
          <Link href={needs[0].href} className="group flex flex-wrap items-center gap-3 rounded-lg text-[15px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
            <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${needs[0].tone === "danger" ? "bg-danger" : needs[0].tone === "warning" ? "bg-warning" : "bg-teal-500"}`} />
            <span className="min-w-0 flex-1 font-medium text-ink">{needs[0].text}</span>
            <span className={`${btnQuiet} !h-11`}>{needs[0].action}</span>
          </Link>
          {needs.length > 1 ? (
            <details className="text-[15px]">
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-sand-ink">{t("home.moreNeeds", { n: needs.length - 1 })}</summary>
              <ul className="mt-1 divide-y divide-sand-2">
                {needs.slice(1).map((n) => (
                  <li key={n.key}>
                    <Link href={n.href} className="group flex min-h-11 items-center gap-3 py-2 focus-visible:outline-2 focus-visible:outline-teal-600">
                      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${n.tone === "danger" ? "bg-danger" : n.tone === "warning" ? "bg-warning" : "bg-teal-500"}`} />
                      <span className="min-w-0 flex-1">{n.text}</span>
                      <span className="shrink-0 text-sm font-medium text-teal-700 group-hover:underline">{n.action}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : (
        <p className="text-[15px] text-neutral-600">{t("needs.allClear")}</p>
      )}
      {/* The detail, below the fold: the week, then results and health. */}
      <div className="border-t border-line pt-6">
        <h2 className="text-xl font-semibold tracking-[-0.02em]">{t("home.thisWeek")}</h2>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <section aria-labelledby="calls-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="calls-title" className="text-xl font-medium tracking-[-0.02em]">{t("home.f.callsWeek")}</h2>
              <nav className={`${segment} text-sm`} aria-label={t("overview.period")}>
                {PERIODS.map(([key, english]) => (
                  <Link key={key} href={key === "7d" ? "/dashboard" : `/dashboard?p=${key}`} aria-current={key === period ? "page" : undefined} className={`${segmentItem(key === period)} !py-1.5 !text-sm`}>
                    {t.maybe(`period.${key}`) ?? english}
                  </Link>
                ))}
              </nav>
            </div>
            <figure className={`${panel} mt-3 px-4 pb-4 pt-12 sm:px-6`}>
              <div className="flex h-40 items-end gap-1 sm:gap-2" role="img" aria-label={t(period === "24h" ? "home.chartHour" : "home.chartDay", { list: buckets.map((b) => `${b.label} ${b.count}`).join(t("home.listSep")) })}>
                {buckets.map((b, i) => {
                  const isPeak = i === peakIndex && b.count > 0;
                  return (
                    <div key={b.start} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                      <span className={`pointer-events-none absolute -top-9 whitespace-nowrap rounded-lg bg-carbon px-2 py-1 text-xs text-white ${isPeak ? "block" : "hidden group-hover:block"}`}>
                        {b.label} {b.count}
                      </span>
                      <div
                        className={`w-full max-w-[12px] rounded-full ${isPeak ? "bg-[linear-gradient(180deg,#00d4b4,#007a69)]" : b.count ? "bg-[#bfeee4] group-hover:bg-teal-300" : "bg-[#e6efee]"}`}
                        style={{ height: b.count ? `${Math.max(10, (b.count / peak) * 100)}%` : "6px" }}
                      />
                    </div>
                  );
                })}
              </div>
              <div aria-hidden className="mt-3 flex gap-1 text-[13px] text-neutral-500 sm:gap-2">
                {buckets.map((b, i) => {
                  const every = buckets.length > 12 ? Math.ceil(buckets.length / 6) : 1;
                  return <span key={b.start} className="flex-1 truncate text-center">{(buckets.length - 1 - i) % every === 0 ? b.label : ""}</span>;
                })}
              </div>
            </figure>
          </section>

        </div>
        <div className="min-w-0">
          <section aria-labelledby="hours-title">
            <h2 id="hours-title" className="text-xl font-medium tracking-[-0.02em]">{t("home.f.byHour")}</h2>
            {rows.length ? (
              <figure className="mt-3">
                <svg role="img" aria-label={t("home.f.byHour")} viewBox="0 0 300 115" className="h-36 w-full" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="hj-hour-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#00b89c" stopOpacity="0.55" />
                      <stop offset="1" stopColor="#00b89c" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={`${hourLine} L300,115 L0,115 Z`} fill="url(#hj-hour-fill)" />
                  <path d={hourLine} fill="none" stroke="#00b89c" strokeWidth={2.4} />
                </svg>
                <div aria-hidden className="mt-2 flex justify-between text-[13px] text-neutral-500" dir="ltr">
                  {[fromHour, Math.round(fromHour + (toHour - fromHour) / 3), Math.round(fromHour + (2 * (toHour - fromHour)) / 3), toHour].map((h) => (
                    <span key={h}>{hourLabel(h)}</span>
                  ))}
                </div>
              </figure>
            ) : (
              <p className="mt-3 text-[15px] text-neutral-600">{t("home.f.noHours")}</p>
            )}
          </section>
        </div>
      </div>
      <section aria-label={t("home.results")} className={`grid grid-cols-1 gap-4 ${estimate != null ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {estimate != null ? (
        <Link href="/dashboard/settings/smart#revenue" className={`${panel} block p-5 transition-colors hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-teal-600`}>
          <div className="text-xs font-medium text-slate">{t("home.earned", { period: periodName })}</div>
          {(
            <>
              <div className="mt-1 text-[1.875rem] font-semibold tabular-nums tracking-[-0.035em]">{money(estimate)}</div>
              <div className="text-xs text-slate">{t("home.estimate", { leads: leadsText(leads), rate: x?.close_rate ?? 0, value: ltr(money(x?.job_value_cents ?? 0)) })}</div>
            </>
          )}
        </Link>
        ) : null}
        <Link href="/dashboard/messages" className={`${panel} block p-5 transition-colors hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-teal-600`}>
          <div className="text-xs font-medium text-slate">{t("home.calledBack")}</div>
          <div className="mt-1 text-[1.875rem] font-semibold tabular-nums tracking-[-0.035em]">{callbacks.percent == null ? "–" : `${callbacks.percent}%`}</div>
          <div className={`text-xs ${callbacks.overdue ? "font-medium text-danger-text" : "text-slate"}`}>
            {callbacks.overdue ? t("home.waitingOverDay", { n: callbacks.overdue }) : t("home.nobodyWaiting")}
          </div>
        </Link>
        <Link href="#health" className={`${panel} block p-5 transition-colors hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-teal-600`}>
          <div className="text-xs font-medium text-slate">{t("home.healthScore")}</div>
          <div className="mt-1 flex items-baseline gap-1 text-[1.875rem] font-semibold tabular-nums tracking-[-0.035em]">
            {health.score}<span className="text-sm text-slate">/100</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-neutral-100">
            <div className={`h-1.5 rounded-full ${health.score >= 80 ? "bg-teal-500" : health.score >= 50 ? "bg-warning" : "bg-danger"}`} style={{ width: `${health.score}%` }} />
          </div>
        </Link>
      </section>


      <div>
        <section aria-labelledby="latest-title" className={panel}>
          <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
            <h2 id="latest-title" className="text-[17px] font-semibold tracking-[-0.015em]">{t("overview.latest")}</h2>
            {calls.length ? <Link href="/dashboard/calls" className={`${link} text-sm`}>{t("home.seeAll")}</Link> : null}
          </div>
          {calls.length ? (
            <ul className="px-2 pb-2">
              {calls.map((c) => {
                const name = c.caller_e164 ? names.get(c.caller_e164) : undefined;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/dashboard/calls?id=${c.id}`}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600"
                    >
                      <Avatar name={name} seed={c.caller_e164} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-sm font-medium" dir="auto">{name ?? (c.caller_e164 ? ltr(formatPhone(c.caller_e164)) : t("common.unknownCaller"))}</span>
                          <time dateTime={c.started_at} className="shrink-0 text-xs text-slate">{when(c.started_at, locale)}</time>
                        </span>
                        <span className="mt-0.5 flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm text-neutral-600" dir="auto">
                            {c.summary ?? endedText(c.ended_reason, t) ?? t("call.noSummary")}
                          </span>
                          <span className="shrink-0 font-mono text-xs tabular-nums text-slate">{lengthOf(c.duration_seconds, t)}</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 pb-6 pt-2 text-sm text-neutral-600">
              {t("overview.noCallsYet")}{" "}
              {setup.number ? t("overview.callToHear", { number: ltr(formatPhone(setup.number)) }) : t("overview.chooseNumber")}
            </p>
          )}
        </section>

      </div>

      {health.todo.length ? (
        <section id="health" aria-labelledby="health-title" className={`${panel} scroll-mt-20 p-5 sm:p-6`}>
          <h2 id="health-title" className="text-[17px] font-semibold tracking-[-0.015em]">{t("home.health.title")}</h2>
          <p className="mt-0.5 text-sm text-neutral-600">{t("home.health.intro")}</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {health.todo.map((i) => (
              <li key={i.key}>
                <Link href={i.href} className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-4 py-3 text-sm transition-colors hover:border-neutral-300 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-teal-600">
                  <span>{fixText(i)}</span>
                  <span className="shrink-0 font-mono text-xs text-slate">+{i.weight}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg bg-neutral-50 px-4 py-3">
      <dt className="text-xs font-medium text-slate">{label}</dt>
      <dd className="mt-1 text-[1.75rem] font-semibold tabular-nums tracking-[-0.035em]">{value}</dd>
      {note ? <dd className="text-xs text-slate">{note}</dd> : null}
    </div>
  );
}

function PhoneGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
    </svg>
  );
}

function CheckGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

const GLYPHS = {
  phone: "M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  inbox: "M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z",
  voice: "M5 9v6M9.5 5v14M14.5 8v8M19 10.5v3",
  people: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
};

function IconBox({ name, tone = "white" }: { name: keyof typeof GLYPHS; tone?: "white" | "mint" | "grey" }) {
  return (
    <span aria-hidden className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone === "white" ? "border border-black/5 bg-white" : tone === "mint" ? "bg-[#d4f1ec]" : "bg-[#e6eaec]"} text-teal-800`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={GLYPHS[name]} /></svg>
    </span>
  );
}

function SmallTile({ icon, label, value, grey }: { icon: keyof typeof GLYPHS; label: string; value: string; grey?: boolean }) {
  return (
    <div className={`${tileSoft} !p-4`}>
      <IconBox name={icon} tone={grey ? "grey" : "mint"} />
      <dt className={`${caption} mt-4 !text-xs`}>{label}</dt>
      <dd className="mt-1 text-[1.4rem] font-medium tabular-nums tracking-[-0.02em]">{value}</dd>
    </div>
  );
}

// Status details (design v6): what the status says, and the facts behind it, with times.
function StatusSheet({ rs, number, locale, t, back }: { rs: Awaited<ReturnType<typeof loadReceptionistStatus>>; number: string | null; locale: Locale; t: Awaited<ReturnType<typeof getT>>["t"]; back: string }) {
  const f = rs.facts;
  const at = (iso: string | null) => (iso ? new Date(iso).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : null);
  const ago = (iso: string | null) => {
    if (!iso) return null;
    const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    return m < 1 ? t("status.justNow") : m < 120 ? t("status.minAgo", { n: m }) : at(iso);
  };
  const rows: Array<[string, string, boolean]> = [
    [t("status.r.service"), f.heartbeatAt ? t("status.v.service", { when: ago(f.heartbeatAt) ?? "" }) : t("status.v.serviceNone"), rs.state !== "unknown" && !!f.heartbeatAt],
    [t("status.r.line"), number ? ltr(formatPhone(number)) : t("status.v.noNumber"), !!number],
    [t("status.r.routed"), f.lastRoutedCallAt ? t("status.v.routed", { when: at(f.lastRoutedCallAt) ?? "" }) : t("status.v.routedNone"), !!f.lastRoutedCallAt],
    [t("status.r.settings"), !f.published ? t("status.v.draft") : rs.applying ? t("status.v.applying") : t("status.v.applied"), f.published && !rs.applying],
  ];
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center lg:items-stretch lg:justify-end">
      <Link href={back} scroll={false} aria-label={t("status.close")} className="hj-fade absolute inset-0 bg-ink/30" />
      <section role="dialog" aria-modal="true" aria-labelledby="status-title" className="hj-sheet relative max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-[0_24px_60px_-12px_rgba(10,26,31,.28)] lg:h-full lg:max-h-none lg:w-[26rem] lg:rounded-none lg:rounded-s-3xl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="status-title" className="text-xl font-semibold tracking-[-0.02em]">{t("status.title")}</h2>
          <Link href={back} scroll={false} autoFocus className={btnQuiet}>{t("status.close")}</Link>
        </div>
        <p className="mt-2 text-[15px] font-medium text-ink">{t(`home.state.${rs.state}` as MessageKey)}</p>
        <ul className="mt-5 divide-y divide-line rounded-2xl border border-line">
          {rows.map(([k, v, ok]) => (
            <li key={k} className="flex items-start gap-3 p-4">
              <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${ok ? "bg-teal-500" : "border border-dashed border-neutral-500"}`} />
              <span className="min-w-0">
                <span className="block text-sm text-neutral-600">{k}</span>
                <span className="block text-[15px] text-ink">{v}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm leading-relaxed text-neutral-600">{t("status.explain")}</p>
      </section>
    </div>
  );
}
