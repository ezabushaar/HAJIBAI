import Link from "next/link";
import { link, panel } from "@/components/ui";
import { clock } from "@/lib/core/analytics";
import { formatPhone } from "@/lib/core/phone";
import { TAG_LABELS } from "@/lib/core/csv";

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
  tags?: string[] | null;
};
export type CallFull = CallSummary & { transcript: unknown };
type Turn = { role: string; text: string };

export const callerName = (call: Pick<CallSummary, "caller_e164">) => (call.caller_e164 ? formatPhone(call.caller_e164) : "Unknown caller");
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
export const lengthOf = (seconds: number | null) => (seconds == null ? "In progress" : clock(seconds));

// One call: who, when, how long, the summary and the transcript. Used in the calls inbox panel and
// on the call's own page.
export function CallDetail({ call, headingLevel = 2 }: { call: CallFull; headingLevel?: 1 | 2 }) {
  const turns: Turn[] = Array.isArray(call.transcript) ? (call.transcript as Turn[]) : [];
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <article className="space-y-5">
      <header>
        <Heading className={`text-xl font-medium tracking-[-0.02em] ${call.caller_e164 ? "font-mono tabular-nums" : ""}`}>{callerName(call)}</Heading>
        <div className="mt-2"><TagChips tags={call.tags} /></div>
        <p className="mt-1 text-sm text-neutral-600">
          <time dateTime={call.started_at}>{new Date(call.started_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time>
          {call.duration_seconds != null ? <>, <span className="font-mono tabular-nums">{clock(call.duration_seconds)}</span> long</> : ""}
          {call.ended_reason ? `. ${ENDED[call.ended_reason] ?? call.ended_reason}.` : ""}
        </p>
      </header>
      {call.summary ? (
        <div className={`${panel} bg-neutral-25 p-4`}>
          <div className="text-xs font-medium text-slate">Summary</div>
          <p dir="auto" className="mt-1 text-[15px]">{call.summary}</p>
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
                  <p dir="auto" className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${caller ? "bg-neutral-100 text-carbon" : "bg-carbon text-white"}`}>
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
            t === "urgent" ? "border-red-300 bg-red-50 text-red-800" : t === "new_lead" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-neutral-300 bg-white text-neutral-700"
          }`}
        >
          {TAG_LABELS[t] ?? t}
        </span>
      ))}
    </span>
  );
}

