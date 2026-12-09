import Link from "next/link";
import type { TrialStatus } from "@/lib/core/billing";
import { translator, type Locale, type Translate } from "@/lib/i18n/messages";

// The free trial at a glance: days and calls left, and the way to keep the line after it ends.
// "compact" is the sidebar version. The full version is shown above the page once the trial has
// ended, because then calls are not answered and that must not be missed.
export function TrialCard({ trial, compact, locale = "en" }: { trial: TrialStatus; compact?: boolean; locale?: Locale }) {
  if (!trial.onTrial) return null;
  const t = translator(locale);
  const ended = !trial.active;
  const daysShare = Math.min(1, trial.daysLeft / 14);
  const callsShare = trial.callLimit ? trial.callsLeft / trial.callLimit : 0;

  if (compact) {
    return (
      <div className={`rounded-xl border p-3 text-sm ${ended ? "border-danger/30 bg-danger-subtle" : "border-neutral-200 bg-neutral-50"}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold">{ended ? t("trial.ended") : t("trial.title")}</span>
        </div>
        {ended ? (
          <p className="mt-1 text-xs text-danger-text">{t("trial.notAnswered")}</p>
        ) : (
          <div className="mt-2 space-y-2">
            <Meter t={t} ar={locale === "ar"} label={t("trial.daysLeft")} value={trial.daysLeft} share={daysShare} />
            <Meter t={t} ar={locale === "ar"} label={t("trial.callsLeft")} value={trial.callsLeft} of={trial.callLimit} share={callsShare} />
          </div>
        )}
        <Link
          href="/dashboard/billing"
          className="mt-3 flex h-8 w-full items-center justify-center rounded-md bg-carbon text-[13px] font-medium text-white hover:bg-graphite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
        >
          {ended ? t("trial.subscribe") : t("trial.upgrade")}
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
      <div className="font-semibold">{ended ? t("trial.ended") : t("trial.title")}</div>
      <Meter t={t} ar={locale === "ar"} label={t("trial.daysLeft")} value={trial.daysLeft} share={daysShare} />
      <Meter t={t} ar={locale === "ar"} label={t("trial.callsLeft")} value={trial.callsLeft} of={trial.callLimit} share={callsShare} />
      <div className="ms-auto flex items-center gap-3">
        {ended ? <span className="text-danger-text">{t("trial.notAnswered")}</span> : null}
        <Link href="/dashboard/billing" className="rounded-md bg-carbon px-3 py-1.5 font-medium text-white hover:opacity-90">
          {ended ? t("trial.subscribe") : t("trial.upgrade")}
        </Link>
      </div>
    </div>
  );
}

// Arabic text is not set in the monospace font, which has no Arabic letters.
function Meter({ t, ar, label, value, of, share }: { t: Translate; ar: boolean; label: string; value: number; of?: number; share: number }) {
  return (
    <div className="min-w-36">
      <div className="flex justify-between gap-4 text-xs text-slate">
        <span>{label}</span>
        <span className={`tabular-nums text-carbon ${ar ? "" : "font-mono"}`}>{of ? t("trial.of", { value, total: of }) : value}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-neutral-200" role="presentation">
        <div className="h-1.5 rounded-full bg-carbon" style={{ width: `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%` }} />
      </div>
    </div>
  );
}
