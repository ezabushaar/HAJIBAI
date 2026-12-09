import type { Metadata } from "next";
import Link from "next/link";
import { link, panel } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calls" };

const length = (seconds: number | null) =>
  seconds == null ? "in progress or not recorded" : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;

const ENDED: Record<string, string> = {
  caller_hung_up: "Caller hung up",
  receptionist_ended: "Ended by the receptionist",
  silence: "Ended after silence",
  time_limit: "Reached the time limit",
};

export default async function Calls() {
  const { supabase } = await requireOrg();
  const { data } = await supabase
    .from("calls")
    .select("id, dialed_e164, caller_e164, started_at, duration_seconds, ended_reason, summary")
    .order("started_at", { ascending: false })
    .limit(100);
  return (
    <section>
      <h1 className="mb-1 text-xl font-semibold tracking-tight">Calls</h1>
      <p className="mb-4 text-sm text-neutral-600">
        Every call with the caller&apos;s number. Turn on transcripts under Receptionist, Call handling, to see what was said. Audio is not recorded.
      </p>
      {!data?.length ? <p className="text-neutral-600">No calls yet.</p> : null}
      {data?.length ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-cloud text-xs text-slate">
              <tr>
                <th className="p-3 font-medium">Started</th>
                <th className="p-3 font-medium">Caller</th>
                <th className="p-3 font-medium">Length</th>
                <th className="p-3 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {data.map((c) => (
                <tr key={c.id}>
                  <td className="p-3">
                    <Link href={`/dashboard/calls/${c.id}`} className={link}>{new Date(c.started_at).toLocaleString("en-US")}</Link>
                  </td>
                  <td className="p-3 font-mono text-[13px] tabular-nums">{c.caller_e164 ? formatPhone(c.caller_e164) : "Unknown"}</td>
                  <td className="p-3 font-mono text-[13px] tabular-nums">{length(c.duration_seconds)}</td>
                  <td className="max-w-md p-3 text-neutral-700">{c.summary ? c.summary.slice(0, 140) : ENDED[c.ended_reason ?? ""] ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
