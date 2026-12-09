import { adminUsageAction } from "@/app/actions/admin-usage";
import { USAGE_ERRORS } from "@/components/admin/plan-allowances";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, input, label, overline, panel } from "@/components/ui";
import type { Loaded } from "@/lib/server/admin";
import type { OrgUsage } from "@/lib/server/admin-usage";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "medium" });
const SOURCE: Record<string, string> = { override: "set by staff for this organization", plan: "from its plan", none: "not set" };

// Minutes this period for one organization, and the staff form to raise its cap or change what
// happens at the limit.
export function OrgUsageSection({
  res,
  orgId,
  orgName,
  done,
  error,
}: {
  res: Loaded<OrgUsage>;
  orgId: string;
  orgName: string;
  done?: string | string[];
  error?: string | string[];
}) {
  const err = typeof error === "string" ? (USAGE_ERRORS[error] ?? USAGE_ERRORS.failed) : null;
  return (
    <section id="usage" className="scroll-mt-6">
      <h2 className="text-lg font-semibold">Minutes this period</h2>
      {done ? <div className="mt-2"><Notice tone="ok">Saved. The change is in the audit trail below.</Notice></div> : null}
      {err ? <div className="mt-2"><Notice tone="bad">{err}</Notice></div> : null}
      {!res.ok ? <div className="mt-2"><Notice tone="bad">Usage could not be loaded: {res.reason}</Notice></div> : (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className={`${panel} p-4`}>
            <h3 className={overline}>Usage</h3>
            {res.data.usage ? (
              <dl className="mt-2 grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
                <dt className="text-neutral-600">Period</dt>
                <dd>{day(res.data.usage.periodStart)} to {day(res.data.usage.periodEnd)}</dd>
                <dt className="text-neutral-600">Used</dt>
                <dd>
                  {res.data.usage.usedMinutes} minutes
                  {res.data.usage.percent != null ? ` (${res.data.usage.percent}%)` : ""}
                  {res.data.usage.unfinished ? `, plus ${res.data.usage.unfinished} calls with no recorded length` : ""}
                </dd>
                <dt className="text-neutral-600">Included</dt>
                <dd>
                  {res.data.usage.allowanceMinutes != null ? `${res.data.usage.allowanceMinutes} minutes, ` : ""}
                  {SOURCE[res.data.usage.source]}
                </dd>
                <dt className="text-neutral-600">At the limit</dt>
                <dd>{res.data.atLimit === "continue" ? "Answer as usual" : "Limited: answer briefly and take a message"}</dd>
                <dt className="text-neutral-600">State</dt>
                <dd>{{ ok: "Under 80%", warning: "Over 80%", over: "Allowance used up", no_cap: "No cap" }[res.data.usage.state]}</dd>
              </dl>
            ) : <p className="mt-2 text-sm text-neutral-600">No usage row.</p>}
          </div>
          <form action={adminUsageAction} className={`${panel} space-y-3 p-4`}>
            <h3 className="font-medium">Cap and limit behavior</h3>
            <input type="hidden" name="org" value={orgId} />
            <p className="text-sm text-neutral-600">
              A cap here replaces the plan&apos;s included minutes for this organization only. Leave it empty to use the plan&apos;s. Nothing is charged.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="usage-minutes" className={label}>Minutes per period</label>
                <input id="usage-minutes" name="minutes" type="number" min={1} max={1000000} defaultValue={res.ok ? (res.data.overrideMinutes ?? "") : ""} className={`${input} mt-1`} />
              </div>
              <div>
                <label htmlFor="usage-at-limit" className={label}>At the limit</label>
                <select id="usage-at-limit" name="at_limit" defaultValue={res.ok ? res.data.atLimit : "limited"} className={`${input} mt-1`}>
                  <option value="limited">Limited (safe default)</option>
                  <option value="continue">Answer as usual</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="usage-note" className={label}>Reason (kept in the audit trail)</label>
              <input id="usage-note" name="note" required minLength={3} maxLength={500} className={`${input} mt-1`} />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4" />
              <span>I want to change the minute cap of {orgName}.</span>
            </label>
            <SubmitButton className={btn} pendingText="Saving...">Save</SubmitButton>
          </form>
        </div>
      )}
    </section>
  );
}
