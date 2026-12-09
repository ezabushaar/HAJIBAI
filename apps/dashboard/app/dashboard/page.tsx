import Link from "next/link";
import { btn, link, panel } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { integrationStatus } from "@/lib/server/env";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";

export default async function Overview() {
  const { supabase } = await requireOrg();
  const [setup, msgs, calls] = await Promise.all([
    loadSetup(supabase),
    supabase.from("messages").select("id, urgency", { count: "exact" }).eq("status", "new"),
    supabase.from("calls").select("id", { count: "exact", head: true }),
  ]);
  const urgent = (msgs.data ?? []).filter((m) => m.urgency === "urgent").length;
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const answering = integrationStatus().voiceServiceLive;
  const published = !!setup.config?.published;
  const remaining = Object.values(setup.steps).filter((done) => !done).length;
  return (
    <div className="space-y-6">
      {remaining ? (
        <div className={`${panel} flex flex-wrap items-center justify-between gap-4 border-carbon p-5`}>
          <div>
            <h1 className="font-semibold">Setup is not finished</h1>
            <p className="mt-1 text-sm text-neutral-600">
              {remaining === 1 ? "One step is left" : `${remaining} steps are left`} before callers can reach your receptionist.
            </p>
          </div>
          <Link href="/onboarding" className={btn}>Continue setup</Link>
        </div>
      ) : null}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="New messages" value={String(msgs.count ?? 0)} note={urgent ? `${urgent} urgent` : "none urgent"} href="/dashboard/messages" />
        <Stat label="Calls answered" value={String(calls.count ?? 0)} note="all time" href="/dashboard/calls" />
        <Stat
          label="Receptionist"
          value={!published ? "Draft" : answering ? "Live" : "Approved"}
          note={!published ? "callers hear nothing yet" : answering ? "callers hear the approved version" : "phone service not switched on yet"}
          href="/dashboard/settings"
        />
        <Stat
          label="Phone number"
          value={setup.number ? formatPhone(setup.number) : "None yet"}
          note={setup.number ? "your receptionist line" : "choose one to take calls"}
          href="/dashboard/number"
          small
        />
      </section>
      {setup.number ? (
        <p className="text-sm text-neutral-600">
          {answering
            ? `Callers reach Hajib on ${formatPhone(setup.number)}. To keep your current number, forward it to this line.`
            : `Your number is ${formatPhone(setup.number)}. Calls to it are not answered yet, because the phone service is not switched on.`}{" "}
          <Link href="/dashboard/number" className={link}>Phone number details</Link>
        </p>
      ) : null}
    </div>
  );
}

function Stat({ label, value, note, href, small }: { label: string; value: string; note: string; href: string; small?: boolean }) {
  return (
    <Link href={href} className={`${panel} block p-4 hover:border-neutral-400`}>
      <div className="text-xs text-slate">{label}</div>
      <div className={`mt-1 tracking-[-0.02em] ${/^[\d(+]/.test(value) ? "font-mono font-medium tabular-nums" : "font-semibold"} ${small ? "text-lg leading-9" : "text-3xl"}`}>{value}</div>
      <div className="text-xs text-slate">{note}</div>
    </Link>
  );
}
