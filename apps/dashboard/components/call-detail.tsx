import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { link } from "@/components/ui";
import { clock } from "@/lib/core/analytics";
import { formatPhone } from "@/lib/core/phone";
import { TAG_LABELS } from "@/lib/core/csv";
import { dateLocale, ltr, translator, type Locale, type Translate } from "@/lib/i18n/messages";
import { rich } from "@/lib/i18n/rich";

// English names of how a call ended. Pages show them through endedText, which has the Arabic.
export const ENDED: Record<string, string> = {
  caller_hung_up: "Caller hung up",
  receptionist_ended: "Ended by the receptionist",
  silence: "Ended after silence",
  time_limit: "Reached the time limit",
  taken_over: "Taken over by your team",
  transferred: "Transferred to staff",
  staff_call_ended: "Team call ended",
  no_answer: "No answer",
  busy: "Line busy",
  rejected: "Declined",
  failed: "Could not connect",
  dial_failed: "Could not dial",
  voicemail: "Left a voicemail",
  opted_out: "Asked not to be called",
};

export type CallSummary = {
  id: string;
  caller_e164: string | null;
  started_at: string;
  duration_seconds: number | null;
  ended_reason: string | null;
  summary: string | null;
  tags?: string[] | null;
};
export type CallFull = CallSummary & { transcript: unknown };
type Turn = { role: string; text: string };

// The number is wrapped so it keeps its order inside Arabic text.
export const callerName = (call: Pick<CallSummary, "caller_e164">, t: Translate = translator("en")) =>
  call.caller_e164 ? ltr(formatPhone(call.caller_e164)) : t("common.unknownCaller");
export const when = (iso: string, locale: Locale = "en") =>
  new Date(iso).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
export const lengthOf = (seconds: number | null, t: Translate = translator("en")) => (seconds == null ? t("call.inProgress") : clock(seconds));
export const endedText = (reason: string | null, t: Translate) =>
  reason ? (t.maybe(`ended.${reason}`) ?? ENDED[reason] ?? reason) : undefined;
export const tagText = (tag: string, t: Translate) => t.maybe(`tag.${tag}`) ?? TAG_LABELS[tag] ?? tag;

// One call: who, when, how long, the summary and the transcript. Used in the calls inbox panel and
// on the call's own page.
export function CallDetail({
  call,
  headingLevel = 2,
  name,
  locale = "en",
  tone = "light",
}: {
  call: CallFull;
  headingLevel?: 1 | 2;
  name?: string;
  locale?: Locale;
  // "dark": Direction F's Carbon call panel in the calls inbox.
  tone?: "light" | "dark";
}) {
  const t = translator(locale);
  const turns: Turn[] = Array.isArray(call.transcript) ? (call.transcript as Turn[]) : [];
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const dark = tone === "dark";
  const muted = dark ? "text-white/60" : "text-neutral-600";
  const label = dark ? "text-[13px] font-medium uppercase tracking-[0.08em] text-white/55" : "text-xs font-medium text-slate";
  return (
    <article className="space-y-6">
      <header className="flex items-start gap-4">
        {dark ? null : <Avatar name={name} seed={call.caller_e164} size="lg" />}
        <div className="min-w-0 flex-1">
          <Heading className={`${dark ? "text-[1.5rem] font-medium" : "text-xl font-semibold"} tracking-[-0.02em] ${name ? "" : "whitespace-nowrap"}`} dir="auto">{name ?? callerName(call, t)}</Heading>
          {name && call.caller_e164 ? <div className={`font-mono text-sm tabular-nums ${muted}`}>{ltr(formatPhone(call.caller_e164))}</div> : null}
          <p className={`mt-1 text-sm ${muted}`}>
            <time dateTime={call.started_at}>{new Date(call.started_at).toLocaleString(dateLocale(locale), { dateStyle: "medium", timeStyle: "short" })}</time>
            {call.duration_seconds != null
              ? rich(t("call.lengthPart"), { length: <span className="font-mono tabular-nums">{clock(call.duration_seconds)}</span> })
              : ""}
            {call.ended_reason ? t("call.endedPart", { reason: endedText(call.ended_reason, t) ?? "" }) : ""}
          </p>
          <div className="mt-2"><TagChips tags={call.tags} locale={locale} /></div>
        </div>
        {call.caller_e164 ? (
          <a
            href={`tel:${call.caller_e164}`}
            className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-medium active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 ${dark ? "bg-teal-500 text-carbon hover:bg-teal-400" : "bg-teal-500 text-carbon hover:bg-teal-400"}`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>
            {t("call.callBack")}
          </a>
        ) : null}
      </header>
      {call.summary ? (
        dark ? (
          <div className="border-t border-white/10 pt-6">
            <div className={label}>{t("call.summary")}</div>
            <p dir="auto" className="mt-2 text-[1.1rem] leading-relaxed text-white">{call.summary}</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-4">
            <div className="text-xs font-medium text-teal-800">{t("call.summary")}</div>
            <p dir="auto" className="mt-1 text-[15px] leading-relaxed">{call.summary}</p>
          </div>
        )
      ) : null}
      {turns.length ? (
        <section aria-label={t("call.transcript")}>
          <div className={`mb-3 ${label}`}>{t("call.transcript")}</div>
          {dark ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-4 text-[15px] leading-relaxed">
              {turns.map((turn, i) => {
                const caller = turn.role === "caller";
                return (
                  <div key={i} className="contents">
                    <dt className={caller ? "text-white/55" : "text-teal-400"}>{caller ? (name ?? t("call.caller")) : "Hajib"}</dt>
                    <dd dir="auto" className="text-white/95">{turn.text}</dd>
                  </div>
                );
              })}
            </dl>
          ) : (
            <ol className="space-y-3">
              {turns.map((turn, i) => {
                const caller = turn.role === "caller";
                return (
                  <li key={i} className={`flex flex-col ${caller ? "items-start" : "items-end"}`}>
                    <div className="mb-0.5 text-[11px] font-medium text-slate">{caller ? t("call.caller") : t("call.receptionist")}</div>
                    <p dir="auto" className={`max-w-[85%] px-3.5 py-2 text-sm leading-relaxed ${caller ? "rounded-2xl rounded-ss-md bg-neutral-100 text-carbon" : "rounded-2xl rounded-se-md bg-carbon text-white"}`}>
                      {turn.text}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      ) : (
        <p className={`text-sm ${muted}`}>
          {rich(t("call.noTranscript"), {
            link: <Link href="/dashboard/settings/calls" className={dark ? "text-teal-300 underline underline-offset-2" : link}>{t("call.noTranscriptLink")}</Link>,
          })}
        </p>
      )}
    </article>
  );
}

export function TagChips({ tags, locale = "en" }: { tags?: string[] | null; locale?: Locale }) {
  if (!tags?.length) return null;
  const t = translator(locale);
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span
          key={tag}
          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
            tag === "urgent" || tag === "complaint" ? "border-transparent bg-danger-subtle text-danger-text" : tag === "order" ? "border-transparent bg-teal-50 text-teal-800" : tag === "new_lead" ? "border-transparent bg-success-subtle text-success-text" : tag === "spam" || tag === "wrong_number" ? "border-transparent bg-neutral-100 text-neutral-600" : "border-transparent bg-info-subtle text-info-text"
          }`}
        >
          {tagText(tag, t)}
        </span>
      ))}
    </span>
  );
}

