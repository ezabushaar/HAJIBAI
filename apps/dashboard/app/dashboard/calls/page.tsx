import type { Metadata } from "next";
import { panel } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calls" };

const length = (seconds: number | null) =>
  seconds == null ? "in progress or not recorded" : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;

export default async function Calls() {
  const { supabase } = await requireOrg();
  const { data } = await supabase
    .from("calls")
    .select("id, dialed_e164, started_at, duration_seconds, language, outcome")
    .order("started_at", { ascending: false })
    .limit(100);
  return (
    <section>
      <h1 className="mb-1 text-xl font-semibold tracking-tight">Calls</h1>
      <p className="mb-4 text-sm text-neutral-600">A log of answered calls. Calls are not recorded, and caller numbers are not shown here.</p>
      {!data?.length ? <p className="text-neutral-600">No calls yet.</p> : null}
      {data?.length ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-cloud text-xs text-slate">
              <tr>
                <th className="p-3 font-medium">Started</th>
                <th className="p-3 font-medium">Line</th>
                <th className="p-3 font-medium">Length</th>
                <th className="p-3 font-medium">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {data.map((c) => (
                <tr key={c.id}>
                  <td className="p-3">{new Date(c.started_at).toLocaleString("en-US")}</td>
                  <td className="p-3 font-mono text-[13px] tabular-nums">{c.dialed_e164 ? formatPhone(c.dialed_e164) : ""}</td>
                  <td className="p-3 font-mono text-[13px] tabular-nums">{length(c.duration_seconds)}</td>
                  <td className="p-3">{c.outcome ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
