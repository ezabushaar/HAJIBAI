import { Notice } from "@/components/notice";
import { panel } from "@/components/ui";
import { usageNotice, type UsageView } from "@/lib/core/usage";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "long" });

// The 80% and 100% notice for the owner. Nothing below 80% or when no allowance is set.
export function UsageNotice({ usage }: { usage: UsageView | null }) {
  const n = usageNotice(usage);
  return n ? <Notice tone={n.tone}>{n.text}</Notice> : null;
}

// Minutes this period on the billing page.
export function UsagePanel({ usage }: { usage: UsageView | null }) {
  if (!usage) return null;
  const capped = usage.allowanceMinutes != null;
  const barColor = usage.state === "over" ? "bg-danger-text" : usage.state === "warning" ? "bg-warning" : "bg-carbon";
  return (
    <div className={`${panel} space-y-3 p-5`}>
      <div>
        <div className="text-sm text-neutral-600">Minutes this period</div>
        <div className="mt-1 text-lg font-semibold">
          {capped ? `${usage.usedMinutes} of ${usage.allowanceMinutes} included minutes` : `${usage.usedMinutes} minutes`}
        </div>
        <p className="text-sm text-neutral-600">
          {day(usage.periodStart)} to {day(usage.periodEnd)}.
          {usage.unfinished ? ` ${usage.unfinished} call${usage.unfinished === 1 ? " is" : "s are"} not counted yet because the length was not recorded.` : ""}
        </p>
      </div>
      {capped ? (
        <div
          className="flex h-2 overflow-hidden rounded-full bg-neutral-200"
          role="progressbar"
          aria-label="Included minutes used"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={usage.bar}
        >
          <div className={barColor} style={{ width: `${usage.bar}%` }} />
        </div>
      ) : (
        <p className="text-sm text-neutral-600">No minute allowance applies to your plan right now.</p>
      )}
      <UsageNotice usage={usage} />
    </div>
  );
}
