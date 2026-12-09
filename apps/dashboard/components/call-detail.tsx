import Link from "next/link";
import { link, panel } from "@/components/ui";
import { clock } from "@/lib/core/analytics";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, ltr, translator, type Locale, type Translate } from "@/lib/i18n/messages";
import { rich } from "@/lib/i18n/rich";

// English names of how a call ended. Pages show them through endedText, which has the Arabic.
export const ENDED: Record<string, string> = {
  caller_hung_up: "Caller hung up",
  receptionist_ended: "Ended by the receptionist",
  silence: "Ended after silence",
  time_limit: "Reached the time limit",
};

export type CallSummary = {
  id: string;
  caller_e164: string | null;
  started_at: string;
  duration_seconds: number | null;
  ended_reason: string | null;
  summary: string | null;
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

// One call: who, when, how long, the summary and the transcript. Used in the calls inbox panel and
// on the call's own page.
export function CallDetail({ call, headingLevel = 2, locale = "en" }: { call: CallFull; headingLevel?: 1 | 2; locale?: Locale }) {
  const t = translator(locale);
  const turns: Turn[] = Array.isArray(call.transcript) ? (call.transcript as Turn[]) : [];
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <article className="space-y-5">
      <header>
        <Heading className={`text-xl font-medium tracking-[-0.02em] ${call.caller_e164 ? "font-mono tabular-nums" : ""}`}>{callerName(call, t)}</Heading>
        <p className="mt-1 text-sm text-neutral-600">
          <time dateTime={call.started_at}>{new Date(call.started_at).toLocaleString(dateLocale(locale), { dateStyle: "medium", timeStyle: "short" })}</time>
          {call.duration_seconds != null
            ? rich(t("call.lengthPart"), { length: <span className="font-mono tabular-nums">{clock(call.duration_seconds)}</span> })
            : ""}
          {call.ended_reason ? t("call.endedPart", { reason: endedText(call.ended_reason, t) ?? "" }) : ""}
        </p>
      </header>
      {call.summary ? (
        <div className={`${panel} bg-neutral-25 p-4`}>
          <div className="text-xs font-medium text-slate">{t("call.summary")}</div>
          <p dir="auto" className="mt-1 text-[15px]">{call.summary}</p>
        </div>
      ) : null}
      {turns.length ? (
        <section aria-label={t("call.transcript")}>
          <div className="mb-3 text-xs font-medium text-slate">{t("call.transcript")}</div>
          <ol className="space-y-3">
            {turns.map((turn, i) => {
              const caller = turn.role === "caller";
              return (
                <li key={i} className={`flex flex-col ${caller ? "items-start" : "items-end"}`}>
                  <div className="mb-0.5 text-[11px] font-medium text-slate">{caller ? t("call.caller") : t("call.receptionist")}</div>
                  <p dir="auto" className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${caller ? "bg-neutral-100 text-carbon" : "bg-carbon text-white"}`}>
                    {turn.text}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        <p className="text-sm text-neutral-600">
          {rich(t("call.noTranscript"), {
            link: <Link href="/dashboard/settings/calls" className={link}>{t("call.noTranscriptLink")}</Link>,
          })}
        </p>
      )}
    </article>
  );
}
