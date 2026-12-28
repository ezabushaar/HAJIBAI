import { RowIcon, type RowIconName } from "@/components/row-icon";
import Link from "next/link";
import { PageHeader } from "@/components/page";
import { btnSmall, panel, segment, segmentItem } from "@/components/ui";
import { UsagePanel } from "@/components/usage";
import { callStats, clock, parsePeriod, periodStart, PERIODS } from "@/lib/core/analytics";
import { callOutcomes, share } from "@/lib/core/results";
import { getT } from "@/lib/i18n/server";
import { requireOrg } from "@/lib/supabase/server";
import { loadUsage } from "@/lib/usage";

export async function generateMetadata() {
  return { title: (await getT()).t("results.title") };
}

// One page that shows what the receptionist did: answered on its own, put through to a person,
// took a message, or the caller hung up. Then the questions it could not answer, most asked
// first, each with a way to answer it, and the minutes used.
export default async function Results({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const period = parsePeriod((await searchParams).p);
  const since = periodStart(period);
  const { supabase, org } = await requireOrg();
  const { t } = await getT();
  const [calls, transfers, messages, gaps, failed, usage] = await Promise.all([
    supabase.from("calls").select("id, started_at, duration_seconds").gte("started_at", since).limit(5000),
    supabase.from("transfer_attempts").select("call_id").eq("status", "connected").gte("created_at", since).limit(5000),
    supabase.from("messages").select("call_id").gte("created_at", since).limit(5000),
    supabase.from("knowledge_gaps").select("id, question, times").eq("status", "open").order("times", { ascending: false }).limit(8),
    supabase.from("transfer_attempts").select("id", { count: "exact", head: true }).neq("status", "connected").gte("created_at", since),
    loadUsage(supabase, org.id),
  ]);
  const rows = (calls.data ?? []) as Array<{ id: string; started_at: string; duration_seconds: number | null }>;
  const ids = (list: unknown) => ((list ?? []) as Array<{ call_id: string | null }>).map((r) => r.call_id).filter((v): v is string => !!v);
  const out = callOutcomes(rows, ids(transfers.data), ids(messages.data));
  const stats = callStats(rows);
  const questions = (gaps.data ?? []) as Array<{ id: string; question: string; times: number }>;

  const parts = [
    { key: "handled", n: out.handled, color: "bg-teal-500", label: t("results.handled") },
    { key: "connected", n: out.connected, color: "bg-carbon", label: t("results.connected") },
    { key: "messages", n: out.messages, color: "bg-warning", label: t("results.messages") },
    { key: "hungUp", n: out.hungUp, color: "bg-neutral-300", label: t("results.hungUp") },
  ];

  return (
    <section className="space-y-6">
      <PageHeader title={t("results.title")}>{t("results.intro")}</PageHeader>

      {/* Suggestions (design v6): the next things worth doing, each from this business's own calls. */}
      {(() => {
        const ideas: Array<{ text: string; href: string; action: string; icon: RowIconName }> = [];
        if (questions[0]) ideas.push({ text: questions[0].times === 1 ? t("sug.questionOne", { q: questions[0].question }) : t("sug.question", { q: questions[0].question, n: questions[0].times }), href: `/dashboard/knowledge?tab=questions`, action: t("sug.answer"), icon: "honest" });
        if (failed.count) ideas.push({ text: failed.count === 1 ? t("sug.transferOne") : t("sug.transfers", { n: failed.count }), href: "/dashboard/settings/staff", action: t("sug.check"), icon: "phone" });
        if (out.total >= 10 && out.hungUp / out.total > 0.2) ideas.push({ text: t("sug.hangups", { pct: Math.round((out.hungUp / out.total) * 100) }), href: "/dashboard/settings", action: t("sug.greeting"), icon: "voice" });
        if (out.total && out.messages / out.total > 0.4) ideas.push({ text: t("sug.messages", { pct: Math.round((out.messages / out.total) * 100) }), href: "/dashboard/knowledge", action: t("sug.addAnswers"), icon: "list" });
        return ideas.length ? (
          <section aria-labelledby="sug-title" className="rounded-2xl bg-sand p-5">
            <h2 id="sug-title" className="text-[15px] font-semibold text-ink">{t("sug.title")}</h2>
            <ul className="mt-2 divide-y divide-sand-2">
              {ideas.slice(0, 3).map((i) => (
                <li key={i.text}>
                  <Link href={i.href} className="group flex min-h-14 items-center gap-3 py-2 focus-visible:outline-2 focus-visible:outline-teal-600">
                    <RowIcon name={i.icon} tone="sand" />
                    <span className="min-w-0 flex-1 text-[15px] text-ink" dir="auto">{i.text}</span>
                    <span className="shrink-0 text-sm font-medium text-teal-700 group-hover:underline">{i.action}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      })()}

      <div className={`${panel} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-[-0.015em]">{t("results.whatHappened")}</h2>
          <nav className={segment} aria-label={t("overview.period")}>
            {PERIODS.map(([key, english]) => (
              <Link
                key={key}
                href={key === "7d" ? "/dashboard/results" : `/dashboard/results?p=${key}`}
                aria-current={key === period ? "page" : undefined}
                className={segmentItem(key === period)}
              >
                {t.maybe(`period.${key}`) ?? english}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-5 flex items-baseline gap-2">
          <span className="text-4xl font-semibold tabular-nums tracking-[-0.04em]">{out.total}</span>
          <span className="text-sm text-slate">{t("results.calls")}</span>
          {out.total ? <span className="ms-auto text-sm text-slate">{t("results.avg", { time: clock(stats.avgSeconds), n: stats.minutes })}</span> : null}
        </div>

        {out.total ? (
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-neutral-100" role="img" aria-label={parts.map((p) => `${p.label}: ${p.n}`).join(", ")}>
            {parts.map((p) => (p.n ? <div key={p.key} className={p.color} style={{ width: `${share(p.n, out.total)}%` }} /> : null))}
          </div>
        ) : null}

        <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {parts.map((p) => (
            <div key={p.key} className="rounded-lg bg-neutral-50 px-4 py-3">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate">
                <span aria-hidden className={`h-2 w-2 rounded-full ${p.color}`} />
                {p.label}
              </dt>
              <dd className="mt-1 text-[1.75rem] font-semibold tabular-nums tracking-[-0.035em]">{p.n}</dd>
              <dd className="text-xs text-slate">{out.total ? t("home.ofCalls", { n: share(p.n, out.total) }) : "–"}</dd>
            </div>
          ))}
        </dl>
        {failed.count ? <p className="mt-4 text-sm text-warning-text">{t(failed.count === 1 ? "results.notConnectedOne" : "results.notConnected", { n: failed.count })}</p> : null}
        {!out.total ? <p className="mt-4 text-sm text-neutral-600">{t("results.none")}</p> : null}
      </div>

      <div className={`${panel} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[17px] font-semibold tracking-[-0.015em]">{t("results.questions")}</h2>
          <Link href="/dashboard/knowledge#questions" className="text-sm font-medium text-teal-700 underline-offset-2 hover:underline">
            {t("results.allQuestions")}
          </Link>
        </div>
        <p className="mt-1 text-sm text-neutral-600">{t("results.questionsIntro")}</p>
        {questions.length ? (
          <ol className="mt-4 divide-y divide-neutral-100">
            {questions.map((q, i) => (
              <li key={q.id} className="flex items-center gap-3 py-3 text-sm">
                <span className="w-5 shrink-0 text-end font-mono text-xs text-slate tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1" dir="auto">{q.question}</span>
                <span className="shrink-0 text-xs text-slate tabular-nums">{t(q.times === 1 ? "results.askedOnce" : "results.asked", { n: q.times })}</span>
                <Link href="/dashboard/knowledge#questions" className={btnSmall}>{t("results.answerIt")}</Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-neutral-600">{t("results.noQuestions")}</p>
        )}
      </div>

      <UsagePanel usage={usage} locale={(await getT()).locale} />
    </section>
  );
}
