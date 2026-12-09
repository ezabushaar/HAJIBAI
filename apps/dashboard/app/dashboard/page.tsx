import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { LiveCall } from "@/components/live-call";
import { TestCall } from "@/components/test-call";
import { ENDED, lengthOf, when, type CallSummary } from "@/components/call-detail";
import { btn, link, panel, pill, segment, segmentItem } from "@/components/ui";
import { callBuckets, callStats, clock, parsePeriod, periodStart, PERIODS, type CallRow } from "@/lib/core/analytics";
import { callbackScore, healthScore, money, revenueEstimate } from "@/lib/core/insights";
import { formatPhone } from "@/lib/core/phone";
import { integrationStatus } from "@/lib/server/env";
import { loadSetup } from "@/lib/setup";
import { canManage, requireOrg } from "@/lib/supabase/server";

const BARS = [6, 10, 8, 14, 11, 18, 24, 16, 28, 22, 32, 20, 26, 14, 20, 12, 16, 9, 12, 7];

function greeting(timeZone: string) {
  let hour = new Date().getUTCHours();
  try {
    hour = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone })) % 24;
  } catch {}
  return hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

export default async function Home({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const period = parsePeriod((await searchParams).p);
  const since = periodStart(period);
  const { supabase, org } = await requireOrg();
  const [setup, todo, recent, taken, gaps, latest] = await Promise.all([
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
  ]);
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [extras, leadCalls, recentMsgs, hoursCount, approvedCount, reasonsCount, liveCalls] = await Promise.all([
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
  ]);
  const rows = (recent.data ?? []) as CallRow[];
  const stats = callStats(rows);
  const timeZone = setup.config?.timezone || "UTC";
  const buckets = callBuckets(rows, period, Date.now(), timeZone);
  const peak = Math.max(1, ...buckets.map((b) => b.count));
  const status = integrationStatus();
  const answering = status.voiceServiceLive;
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
  const periodName = PERIODS.find(([k]) => k === period)?.[1] ?? "7 days";
  const newCount = todo.count ?? 0;

  const steps = [
    { done: setup.steps.basics, label: "Tell us about your business", href: "/onboarding" },
    { done: setup.steps.plan, label: "Start your plan", href: "/dashboard/billing" },
    { done: setup.steps.number, label: "Get a phone number", href: "/dashboard/number" },
    { done: setup.steps.live, label: "Approve and go live", href: "/dashboard/settings" },
  ];
  const remaining = steps.filter((s) => !s.done).length;
  const next = steps.find((s) => !s.done);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.025em] sm:text-[1.875rem]">{greeting(timeZone)}</h1>
        <p className="mt-1 text-[15px] text-neutral-600" dir="auto">Here is how {org.name} is doing.</p>
      </div>

      {/* The one dark card: is the line answering, and how to hear it. */}
      <section aria-label="Your receptionist" className="relative overflow-hidden rounded-2xl bg-carbon p-5 text-white sm:p-7">
        <div aria-hidden className="pointer-events-none absolute -end-16 -top-24 h-72 w-72 rounded-full border border-white/5" />
        <div aria-hidden className="pointer-events-none absolute -end-4 -top-12 h-48 w-48 rounded-full border border-white/5" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-white/70">
              <span aria-hidden className={`h-2 w-2 rounded-full ${!published ? "bg-neutral-400" : answering ? "hj-pulse bg-teal-400" : "bg-warning"}`} />
              {!published ? "Draft, callers hear nothing yet" : answering ? "Live and answering calls" : "Approved, phone service not switched on"}
            </div>
            <div className="mt-3 font-mono text-[1.75rem] font-medium tabular-nums tracking-[-0.02em] sm:text-[2.25rem]">
              {setup.number ? formatPhone(setup.number) : "No number yet"}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {canTest ? <TestCall tone="dark" /> : null}
              {setup.number && published ? (
                <a
                  href={`tel:${setup.number}`}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-carbon transition-transform hover:bg-neutral-100 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
                >
                  <PhoneGlyph />
                  Call from your phone
                </a>
              ) : next && !canTest ? (
                <Link
                  href={next.href}
                  className="inline-flex h-10 items-center rounded-lg bg-teal-500 px-4 text-sm font-medium text-carbon hover:bg-teal-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300"
                >
                  {next.label}
                </Link>
              ) : null}
              <Link
                href="/dashboard/settings"
                className="inline-flex h-10 items-center rounded-lg border border-white/20 px-4 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400"
              >
                Edit greeting and voice
              </Link>
            </div>
          </div>
          <div aria-hidden dir="ltr" className="flex h-14 items-center gap-[4px]">
            {BARS.map((h, i) => (
              <span
                key={i}
                className={`w-[4px] rounded-full ${published && answering ? "hj-voice-bar bg-teal-400" : "bg-white/20"}`}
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
            On a call now
          </h2>
          <ul className="mt-3 space-y-3">
            {live.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <Avatar name={c.caller_e164 ? names.get(c.caller_e164) : undefined} seed={c.caller_e164} size="sm" />
                  <span className="text-sm font-medium">{c.caller_e164 ? names.get(c.caller_e164) ?? formatPhone(c.caller_e164) : "Unknown caller"}</span>
                  <span className="text-xs text-slate">since {new Date(c.started_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
                </span>
                <LiveCall callId={c.id} canTakeOver={canManage(org.role)} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Results" className="grid gap-4 sm:grid-cols-3">
        <Link href="/dashboard/settings/smart#revenue" className={`${panel} block p-5 transition-colors hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-teal-600`}>
          <div className="text-xs font-medium text-slate">Earned from leads, {periodName}</div>
          {estimate != null ? (
            <>
              <div className="mt-1 font-mono text-[1.75rem] font-medium tabular-nums tracking-[-0.02em]">{money(estimate)}</div>
              <div className="text-xs text-slate">Estimate: {leads} {leads === 1 ? "lead" : "leads"} x {x?.close_rate}% x {money(x?.job_value_cents ?? 0)}</div>
            </>
          ) : (
            <>
              <div className="mt-1 font-mono text-[1.75rem] font-medium tabular-nums">{leads} {leads === 1 ? "lead" : "leads"}</div>
              <div className="text-xs text-teal-700 underline underline-offset-2">Add your average sale to see the dollars</div>
            </>
          )}
        </Link>
        <Link href="/dashboard/messages" className={`${panel} block p-5 transition-colors hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-teal-600`}>
          <div className="text-xs font-medium text-slate">Called back within a day</div>
          <div className="mt-1 font-mono text-[1.75rem] font-medium tabular-nums tracking-[-0.02em]">{callbacks.percent == null ? "No data" : `${callbacks.percent}%`}</div>
          <div className={`text-xs ${callbacks.overdue ? "font-medium text-danger-text" : "text-slate"}`}>
            {callbacks.overdue ? `${callbacks.overdue} waiting over a day` : "Nobody waiting over a day"}
          </div>
        </Link>
        <Link href="#health" className={`${panel} block p-5 transition-colors hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-teal-600`}>
          <div className="text-xs font-medium text-slate">Receptionist health</div>
          <div className="mt-1 flex items-baseline gap-1 font-mono text-[1.75rem] font-medium tabular-nums tracking-[-0.02em]">
            {health.score}<span className="text-sm text-slate">/100</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-neutral-100">
            <div className={`h-1.5 rounded-full ${health.score >= 80 ? "bg-teal-500" : health.score >= 50 ? "bg-warning" : "bg-danger"}`} style={{ width: `${health.score}%` }} />
          </div>
        </Link>
      </section>

      {remaining ? (
        <section aria-labelledby="setup-title" className={`${panel} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="setup-title" className="text-[17px] font-semibold tracking-[-0.015em]">Finish setting up</h2>
              <p className="mt-0.5 text-sm text-neutral-600">
                {steps.length - remaining} of {steps.length} done. {remaining === 1 ? "One step" : `${remaining} steps`} until callers reach your receptionist.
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
                  <span className="sr-only">{s.done ? "(done)" : ""}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="calls-title" className={`${panel} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="calls-title" className="text-[17px] font-semibold tracking-[-0.015em]">Calls</h2>
          <nav className={segment} aria-label="Period">
            {PERIODS.map(([key, label]) => (
              <Link key={key} href={key === "7d" ? "/dashboard" : `/dashboard?p=${key}`} aria-current={key === period ? "page" : undefined} className={segmentItem(key === period)}>
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Figure label="Calls" value={String(stats.total)} note={stats.hangUps ? `${stats.hangUps} hung up early` : undefined} />
          <Figure label="Answered" value={String(stats.answered)} note={stats.total ? `${Math.round((stats.answered / stats.total) * 100)}% of calls` : undefined} />
          <Figure label="Average length" value={clock(stats.avgSeconds)} note={`${stats.minutes} minutes in all`} />
          <Figure label="Messages taken" value={String(taken.count ?? 0)} />
        </dl>
        <figure className="mt-6">
          <div className="flex h-36 items-end gap-[3px] sm:gap-1.5" role="img" aria-label={`Calls per ${period === "24h" ? "hour" : "day"}: ${buckets.map((b) => `${b.label} ${b.count}`).join(", ")}`}>
            {buckets.map((b, i) => (
              <div key={b.start} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className={`w-full rounded-t-[4px] transition-colors ${b.count ? (i === buckets.length - 1 ? "bg-teal-500" : "bg-carbon group-hover:bg-graphite") : "bg-neutral-100"}`}
                  style={{ height: b.count ? `${Math.max(6, (b.count / peak) * 100)}%` : "4px" }}
                />
                <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-carbon px-1.5 py-0.5 text-[11px] text-white group-hover:block">
                  {b.count}
                </span>
              </div>
            ))}
          </div>
          <div aria-hidden className="mt-2 flex gap-[3px] text-[11px] text-slate sm:gap-1.5">
            {buckets.map((b, i) => {
              const every = buckets.length > 12 ? Math.ceil(buckets.length / 6) : 1;
              const show = (buckets.length - 1 - i) % every === 0;
              return (
                <span key={b.start} className="flex-1 truncate text-center">
                  {show ? b.label : ""}
                </span>
              );
            })}
          </div>
        </figure>
        {gaps.count ? (
          <p className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-subtle px-4 py-3 text-sm text-warning-text">
            <span>
              Callers asked {gaps.count} {gaps.count === 1 ? "question" : "questions"} your receptionist could not answer.
            </span>
            <Link href="/dashboard/knowledge" className="font-medium underline underline-offset-2">Answer them</Link>
          </p>
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="latest-title" className={panel}>
          <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
            <h2 id="latest-title" className="text-[17px] font-semibold tracking-[-0.015em]">Latest calls</h2>
            {calls.length ? <Link href="/dashboard/calls" className={`${link} text-sm`}>See all</Link> : null}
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
                          <span className="truncate text-sm font-medium" dir="auto">{name ?? (c.caller_e164 ? formatPhone(c.caller_e164) : "Unknown caller")}</span>
                          <time dateTime={c.started_at} className="shrink-0 text-xs text-slate">{when(c.started_at)}</time>
                        </span>
                        <span className="mt-0.5 flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm text-neutral-600" dir="auto">
                            {c.summary ?? ENDED[c.ended_reason ?? ""] ?? "No summary"}
                          </span>
                          <span className="shrink-0 font-mono text-xs tabular-nums text-slate">{lengthOf(c.duration_seconds)}</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-5 pb-6 pt-2 text-sm text-neutral-600">
              No calls yet. {setup.number ? `Call ${formatPhone(setup.number)} to hear your receptionist.` : "Choose a phone number so callers can reach your receptionist."}
            </p>
          )}
        </section>

        <section aria-labelledby="todo-title" className={panel}>
          <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
            <h2 id="todo-title" className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.015em]">
              To call back
              {newCount ? <span className={pill.live}>{newCount} new</span> : null}
            </h2>
            {newCount ? <Link href="/dashboard/messages" className={`${link} text-sm`}>Open messages</Link> : null}
          </div>
          {messages.length ? (
            <ul className="px-2 pb-2">
              {messages.map((m) => (
                <li key={m.id}>
                  <Link
                    href="/dashboard/messages"
                    className="flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600"
                  >
                    <Avatar name={m.caller_name} seed={m.callback_phone ?? m.id} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium" dir="auto">{m.caller_name || "Unknown caller"}</span>
                        {m.urgency === "urgent" ? <span className={pill.danger}>Urgent</span> : null}
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-sm text-neutral-600" dir="auto">{m.body}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 pb-6 pt-2">
              <p className="text-sm text-neutral-600">You are all caught up. New messages from callers land here.</p>
              {!published ? (
                <Link href="/dashboard/settings" className={`${btn} mt-4`}>Review your receptionist</Link>
              ) : null}
            </div>
          )}
        </section>
      </div>

      {health.todo.length ? (
        <section id="health" aria-labelledby="health-title" className={`${panel} scroll-mt-20 p-5 sm:p-6`}>
          <h2 id="health-title" className="text-[17px] font-semibold tracking-[-0.015em]">Make your receptionist better</h2>
          <p className="mt-0.5 text-sm text-neutral-600">Each fix helps callers get a real answer instead of a message.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {health.todo.map((i) => (
              <li key={i.label}>
                <Link href={i.href} className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 px-4 py-3 text-sm transition-colors hover:border-neutral-300 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-teal-600">
                  <span>{i.fix}</span>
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
      <dd className="mt-1 font-mono text-[1.625rem] font-medium tabular-nums tracking-[-0.02em]">{value}</dd>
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
