import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { link } from "@/components/ui";
import { clock } from "@/lib/core/analytics";
import { formatPhone } from "@/lib/core/phone";
import { TAG_LABELS } from "@/lib/core/csv";

export const ENDED: Record<string, string> = {
  caller_hung_up: "Caller hung up",
  receptionist_ended: "Ended by the receptionist",
  silence: "Ended after silence",
  time_limit: "Reached the time limit",
  loop: "Ended when the receptionist could not help",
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
export type CallFull = CallSummary & { transcript: unknown; reply_ms?: number | null };

// How long the caller typically waited for a reply, said the way people say it.
export const replyTime = (ms: number | null | undefined) => (ms == null ? null : `${(ms / 1000).toFixed(1)} s`);
type Turn = { role: string; text: string };

export const callerName = (call: Pick<CallSummary, "caller_e164">) => (call.caller_e164 ? formatPhone(call.caller_e164) : "Unknown caller");
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
export const lengthOf = (seconds: number | null) => (seconds == null ? "In progress" : clock(seconds));

// One call: who, when, how long, the summary and the transcript. Used in the calls inbox panel and
// on the call's own page.
export function CallDetail({ call, headingLevel = 2, name }: { call: CallFull; headingLevel?: 1 | 2; name?: string }) {
  const turns: Turn[] = Array.isArray(call.transcript) ? (call.transcript as Turn[]) : [];
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <article className="space-y-5">
      <header className="flex items-start gap-4">
        <Avatar name={name} seed={call.caller_e164} size="lg" />
        <div className="min-w-0 flex-1">
          <Heading className="text-xl font-semibold tracking-[-0.02em]" dir="auto">{name ?? callerName(call)}</Heading>
          {name && call.caller_e164 ? <div className="font-mono text-sm tabular-nums text-neutral-600">{formatPhone(call.caller_e164)}</div> : null}
          <p className="mt-1 text-sm text-neutral-600">
            <time dateTime={call.started_at}>{new Date(call.started_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time>
            {call.duration_seconds != null ? <>, <span className="font-mono tabular-nums">{clock(call.duration_seconds)}</span> long</> : ""}
            {call.ended_reason ? `. ${ENDED[call.ended_reason] ?? call.ended_reason}.` : ""}
          </p>
          {replyTime(call.reply_ms) ? (
            <p className="mt-1 text-xs text-slate" title="The middle value of how long the caller waited between finishing and hearing the first word back.">
              Typical wait for a reply: <span className="font-mono tabular-nums">{replyTime(call.reply_ms)}</span>
            </p>
          ) : null}
          <div className="mt-2"><TagChips tags={call.tags} /></div>
        </div>
        {call.caller_e164 ? (
          <a
            href={`tel:${call.caller_e164}`}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-carbon px-3 text-sm font-medium text-white hover:bg-graphite active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            Call back
          </a>
        ) : null}
      </header>
      {call.summary ? (
        <div className="rounded-xl border border-teal-100 bg-teal-50/60 p-4">
          <div className="text-xs font-medium text-teal-800">Summary</div>
          <p dir="auto" className="mt-1 text-[15px] leading-relaxed">{call.summary}</p>
        </div>
      ) : null}
      {turns.length ? (
        <section aria-label="Transcript">
          <div className="mb-3 text-xs font-medium text-slate">Transcript</div>
          <ol className="space-y-3">
            {turns.map((t, i) => {
              const caller = t.role === "caller";
              return (
                <li key={i} className={`flex flex-col ${caller ? "items-start" : "items-end"}`}>
                  <div className="mb-0.5 text-[11px] font-medium text-slate">{caller ? "Caller" : "Receptionist"}</div>
                  <p dir="auto" className={`max-w-[85%] px-3.5 py-2 text-sm leading-relaxed ${caller ? "rounded-2xl rounded-ss-md bg-neutral-100 text-carbon" : "rounded-2xl rounded-se-md bg-carbon text-white"}`}>
                    {t.text}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        <p className="text-sm text-neutral-600">
          No transcript for this call. To keep transcripts, turn them on in{" "}
          <Link href="/dashboard/settings/calls" className={link}>Receptionist, Calls</Link>.
        </p>
      )}
    </article>
  );
}

export function TagChips({ tags }: { tags?: string[] | null }) {
  if (!tags?.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <span
          key={t}
          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
            t === "urgent" ? "border-transparent bg-danger-subtle text-danger-text" : t === "new_lead" ? "border-transparent bg-success-subtle text-success-text" : t === "spam" || t === "wrong_number" ? "border-transparent bg-neutral-100 text-neutral-600" : "border-transparent bg-info-subtle text-info-text"
          }`}
        >
          {TAG_LABELS[t] ?? t}
        </span>
      ))}
    </span>
  );
}

