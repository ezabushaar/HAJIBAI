import { Icon, OutcomeBadge, type Outcome } from "@/components/site/ui";

// Product pictures built in HTML, with a fictional business and made-up callers, in the style of
// the real dashboard. Every one carries a "Sample" label. No real data, no fake controls.

type L = "en" | "ar";
const S = {
  en: { sample: "Sample, not a real call", calls: "Today's calls", recap: "Call recap", next: "Next step", biz: "Northside Bakery" },
  ar: { sample: "مثال، ليست مكالمة حقيقية", calls: "مكالمات اليوم", recap: "ملخص المكالمة", next: "الخطوة التالية", biz: "مخبز نورث سايد" },
};

export type CallRow = { time: string; name: string; what: string; outcome: Outcome; label: string };

// Hero: call list on one side, the selected call's recap on the other.
export function DashboardSample({ locale, rows, recap }: {
  locale: L;
  rows: CallRow[];
  recap: { name: string; phone: string; summary: string; facts: Array<[string, string]>; outcome: Outcome; label: string; next: string };
}) {
  const s = S[locale];
  return (
    <figure className="rounded-[22px] border border-[#29434A] bg-ink-2 p-2 shadow-[0_24px_60px_rgba(0,0,0,.35)]">
      <div className="flex items-center justify-between px-3 py-2 text-[13px] text-[#B9C9C7]">
        <span className="font-semibold text-white">{s.biz}</span>
        <span>{s.sample}</span>
      </div>
      <div className="grid gap-2 rounded-2xl bg-canvas p-2 text-ink md:grid-cols-[1fr_1.15fr]">
        <div className="rounded-xl bg-white p-3">
          <p className="px-1 text-[13px] font-semibold text-slate">{s.calls}</p>
          <ul className="mt-2 space-y-1">
            {rows.map((r, i) => (
              <li key={i} className={`rounded-lg p-2.5 ${i === 0 ? "bg-mint ring-1 ring-teal-600/30" : ""}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-semibold" dir="auto">{r.name}</span>
                  <bdi dir="ltr" className="text-[13px] text-slate tabular-nums">{r.time}</bdi>
                </div>
                <p className="mt-0.5 truncate text-[14px] text-slate" dir="auto">{r.what}</p>
                <div className="mt-1.5"><OutcomeBadge kind={r.outcome}>{r.label}</OutcomeBadge></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl bg-white p-4">
          <p className="text-[13px] font-semibold text-slate">{s.recap}</p>
          <p className="mt-1 text-[18px] font-semibold" dir="auto">{recap.name}</p>
          <bdi dir="ltr" className="text-[14px] text-slate tabular-nums">{recap.phone}</bdi>
          <p className="mt-3 text-[15px] leading-[1.55]" dir="auto">{recap.summary}</p>
          <dl className="mt-3 space-y-1.5 text-[14px]">
            {recap.facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line pb-1.5"><dt className="text-slate">{k}</dt><dd className="text-end font-medium" dir="auto">{v}</dd></div>
            ))}
          </dl>
          <div className="mt-3"><OutcomeBadge kind={recap.outcome}>{recap.label}</OutcomeBadge></div>
          <p className="mt-3 rounded-lg bg-canvas p-2.5 text-[14px]"><span className="font-semibold">{s.next}:</span> <span dir="auto">{recap.next}</span></p>
        </div>
      </div>
    </figure>
  );
}

// One outcome card: what the team receives after a call.
export function OutcomeCard({ title, lines, outcome, label, foot, sample }: { title: string; lines: Array<[string, string]>; outcome: Outcome; label: string; foot?: string; sample: string }) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <OutcomeBadge kind={outcome}>{label}</OutcomeBadge>
        <span className="text-[12px] text-slate">{sample}</span>
      </div>
      <p className="mt-4 text-[19px] font-semibold leading-snug" dir="auto">{title}</p>
      <dl className="mt-3 flex-1 space-y-1.5 text-[15px]">
        {lines.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[auto_1fr] gap-3"><dt className="text-slate">{k}</dt><dd className="text-end" dir="auto">{v}</dd></div>
        ))}
      </dl>
      {foot ? <p className="mt-4 border-t border-line pt-3 text-[14px] text-slate">{foot}</p> : null}
    </div>
  );
}

// Approved answers vs a question waiting for review.
export function KnowledgeSample({ rows, sample }: { rows: Array<{ q: string; a: string; state: "approved" | "review"; label: string }>; sample: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-white p-4 sm:p-5">
      <p className="text-[13px] text-slate">{sample}</p>
      <ul className="mt-3 space-y-2">
        {rows.map((r) => (
          <li key={r.q} className="rounded-xl border border-line p-3.5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[15px] font-semibold" dir="auto">{r.q}</p>
              <OutcomeBadge kind={r.state === "approved" ? "answered" : "attention"}>{r.label}</OutcomeBadge>
            </div>
            <p className="mt-1 text-[15px] text-slate" dir="auto">{r.a}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Calendar connected vs request only.
export function CalendarSample({ day, slots, chosen, booked, request, sample }: { day: string; slots: string[]; chosen: number; booked: [string, string]; request: [string, string]; sample: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">{day}</p><p className="text-[13px] text-slate">{sample}</p></div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {slots.map((t, i) => (
          <span key={t} className={`flex min-h-10 items-center justify-center rounded-lg border text-[14px] tabular-nums ${i === chosen ? "border-ink bg-mint font-semibold" : "border-line text-slate"}`} dir="ltr">{t}</span>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-3"><span className="text-[14px]" dir="auto">{booked[1]}</span><OutcomeBadge kind="confirmed">{booked[0]}</OutcomeBadge></div>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-3"><span className="text-[14px]" dir="auto">{request[1]}</span><OutcomeBadge kind="requested">{request[0]}</OutcomeBadge></div>
      </div>
    </div>
  );
}

// Routing: the call goes to your team, and if nobody picks up, it becomes a message.
export function RouteDiagram({ steps, fallback }: { steps: Array<{ icon: string; title: string; note: string }>; fallback: { title: string; note: string } }) {
  return (
    <div className="rounded-[22px] border border-line bg-white p-4 sm:p-5">
      <ol className="space-y-0">
        {steps.map((s, i) => (
          <li key={s.title} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 ? <span aria-hidden className="absolute start-[19px] top-10 h-[calc(100%-32px)] w-px bg-teal-600/40" /> : null}
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-mint text-mint-ink"><Icon name={s.icon} /></span>
            <div className="pt-1"><p className="text-[15px] font-semibold">{s.title}</p><p className="text-[14px] text-slate">{s.note}</p></div>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex gap-3 rounded-xl border border-dashed border-ink/25 p-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-sand-2 text-sand-ink"><Icon name="note" /></span>
        <div className="pt-1"><p className="text-[15px] font-semibold">{fallback.title}</p><p className="text-[14px] text-slate">{fallback.note}</p></div>
      </div>
    </div>
  );
}

// The follow-up queue: needs action, waiting, closed.
export function MessagesSample({ rows, sample, head }: { rows: Array<{ name: string; what: string; outcome: Outcome; label: string; time: string }>; sample: string; head: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">{head}</p><p className="text-[13px] text-slate">{sample}</p></div>
      <ul className="mt-3 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.name + r.time} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0"><p className="text-[15px] font-semibold" dir="auto">{r.name}</p><p className="text-[14px] text-slate" dir="auto">{r.what}</p></div>
            <div className="flex flex-none flex-col items-end gap-1"><OutcomeBadge kind={r.outcome}>{r.label}</OutcomeBadge><bdi dir="ltr" className="text-[13px] text-slate tabular-nums">{r.time}</bdi></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
