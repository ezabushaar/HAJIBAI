import Link from "next/link";
import type { TrialStatus } from "@/lib/core/billing";

// The free trial at a glance: days and calls left, and the way to keep the line after it ends.
// "compact" is the sidebar version. The full version is shown above the page once the trial has
// ended, because then calls are not answered and that must not be missed.
export function TrialCard({ trial, compact }: { trial: TrialStatus; compact?: boolean }) {
  if (!trial.onTrial) return null;
  const ended = !trial.active;
  const daysShare = Math.min(1, trial.daysLeft / 14);
  const callsShare = trial.callLimit ? trial.callsLeft / trial.callLimit : 0;

  if (compact) {
    return (
      <div className={`rounded-xl border p-3 text-sm ${ended ? "border-danger/30 bg-danger-subtle" : "border-neutral-200 bg-neutral-50"}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">{ended ? "Free trial ended" : "Free trial"}</span>
        </div>
        {ended ? (
          <p className="mt-1 text-xs text-danger-text">Calls are not answered until you subscribe.</p>
        ) : (
          <div className="mt-2 space-y-2">
            <Meter label="Days left" value={trial.daysLeft} share={daysShare} />
            <Meter label="Calls left" value={trial.callsLeft} of={trial.callLimit} share={callsShare} />
          </div>
        )}
        <Link
          href="/dashboard/billing"
          className="mt-3 flex h-8 w-full items-center justify-center rounded-md bg-carbon text-[13px] font-medium text-white hover:bg-graphite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          {ended ? "Subscribe" : "Upgrade"}
        </Link>
      </div>
    );
  }

  return (
    <div
      className={`mb-6 flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg border px-4 py-3 text-sm ${
        ended ? "border-danger/30 bg-danger-subtle" : "border-neutral-200 bg-neutral-50"
      }`}
    >
      <div className="font-semibold">{ended ? "Free trial ended" : "Free trial"}</div>
      <Meter label="Days left" value={trial.daysLeft} share={daysShare} />
      <Meter label="Calls left" value={trial.callsLeft} of={trial.callLimit} share={callsShare} />
      <div className="ms-auto flex items-center gap-3">
        {ended ? <span className="text-danger-text">Calls are not answered until you subscribe.</span> : null}
        <Link href="/dashboard/billing" className="rounded-md bg-carbon px-3 py-1.5 font-medium text-white hover:opacity-90">
          {ended ? "Subscribe" : "Upgrade"}
        </Link>
      </div>
    </div>
  );
}

function Meter({ label, value, of, share }: { label: string; value: number; of?: number; share: number }) {
  return (
    <div className="min-w-36">
      <div className="flex justify-between gap-4 text-xs text-slate">
        <span>{label}</span>
        <span className="font-mono tabular-nums text-carbon">{of ? `${value} of ${of}` : value}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-neutral-200" role="presentation">
        <div className="h-1.5 rounded-full bg-carbon" style={{ width: `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%` }} />
      </div>
    </div>
  );
}
