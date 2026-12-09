import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { link, panel } from "@/components/ui";
import { clock } from "@/lib/core/analytics";
import { formatPhone } from "@/lib/core/phone";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Call" };

const ENDED: Record<string, string> = {
  caller_hung_up: "Caller hung up",
  receptionist_ended: "Ended by the receptionist",
  silence: "Ended after silence",
  time_limit: "Reached the time limit",
};

type Turn = { role: string; text: string };

export default async function CallDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireOrg();
  // Row level security limits this to the signed-in user's own organization.
  const { data: call } = await supabase
    .from("calls")
    .select("id, caller_e164, dialed_e164, started_at, duration_seconds, ended_reason, summary, transcript")
    .eq("id", id)
    .maybeSingle();
  if (!call) notFound();
  const turns: Turn[] = Array.isArray(call.transcript) ? (call.transcript as Turn[]) : [];
  return (
    <section className="max-w-3xl space-y-5">
      <Link href="/dashboard/calls" className={link}>All calls</Link>
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{call.caller_e164 ? formatPhone(call.caller_e164) : "Unknown caller"}</h1>
        <p className="mt-1 text-sm text-neutral-600">
          {new Date(call.started_at).toLocaleString("en-US")}
          {call.duration_seconds != null ? `, ${clock(call.duration_seconds)} long` : ""}
          {call.ended_reason ? `. ${ENDED[call.ended_reason] ?? call.ended_reason}.` : ""}
        </p>
      </div>
      {call.summary ? (
        <div className={`${panel} p-4`}>
          <div className="text-xs text-slate">Summary</div>
          <p className="mt-1">{call.summary}</p>
        </div>
      ) : null}
      {turns.length ? (
        <ol className="space-y-3">
          {turns.map((t, i) => (
            <li key={i} className={t.role === "caller" ? "" : "ps-6"}>
              <div className="text-xs font-medium text-slate">{t.role === "caller" ? "Caller" : "Receptionist"}</div>
              <p dir="auto" className="mt-0.5">{t.text}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-neutral-600">
          No transcript for this call. Turn on transcripts under <Link href="/dashboard/settings" className={link}>Receptionist</Link>, Call handling.
        </p>
      )}
    </section>
  );
}
