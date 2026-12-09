import { adminPlanMinutesAction } from "@/app/actions/admin-usage";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, input, label, panel } from "@/components/ui";
import type { Loaded } from "@/lib/server/admin";
import type { PlanAllowance } from "@/lib/server/admin-usage";

export const USAGE_ERRORS: Record<string, string> = {
  confirm: "Tick the confirmation box first. Nothing was changed.",
  note: "Give a reason of 3 to 500 characters. It is kept in the audit trail. Nothing was changed.",
  minutes: "Minutes must be a whole number from 1 to 1000000, or empty. Nothing was changed.",
  input: "That request was not valid. Nothing was changed.",
  not_found: "That organization no longer exists.",
  no_db: "The server database key is not set.",
  role: "Your staff role does not allow this change. Ask an owner.",
  rate: "Too many changes in a short time. Wait a minute and try again. Nothing was changed.",
  failed: "That did not save. Nothing was changed. Try again.",
};

const PLAN_NAMES: Record<string, string> = { standard: "Paying (standard)", trial: "Free trial", pilot: "Pilot" };

// Included minutes per plan, on the platform status page. Empty means no cap for that plan.
export function PlanAllowances({ res, done, error }: { res: Loaded<PlanAllowance[]>; done?: string | string[]; error?: string | string[] }) {
  const err = typeof error === "string" ? (USAGE_ERRORS[error] ?? USAGE_ERRORS.failed) : null;
  return (
    <section id="allowances" className="scroll-mt-6">
      <h2 className="text-lg font-semibold">Included minutes per plan</h2>
      <p className="mt-1 text-sm text-neutral-600">
        Minutes each organization may use per monthly period before the 100% notice and the limit behavior apply. Empty means
        not set: minutes are counted and shown, but no cap applies. Setting a number here changes no price and nothing in Stripe.
      </p>
      {done === "allowance" ? <div className="mt-2"><Notice tone="ok">Saved. The change is in the audit trail.</Notice></div> : null}
      {err ? <div className="mt-2"><Notice tone="bad">{err}</Notice></div> : null}
      {!res.ok ? <p className="mt-2 text-sm text-danger-text">Could not load: {res.reason}</p> : (
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          {res.data.map((p) => (
            <form key={p.plan} action={adminPlanMinutesAction} className={`${panel} space-y-3 p-4`}>
              <input type="hidden" name="plan" value={p.plan} />
              <h3 className="font-medium">{PLAN_NAMES[p.plan] ?? p.plan}</h3>
              <p className={`text-sm ${p.included_minutes == null ? "text-warning-text" : "text-neutral-600"}`}>
                {p.included_minutes == null ? "Not set. No cap applies." : `${p.included_minutes} minutes per period.`}
              </p>
              <div>
                <label htmlFor={`minutes-${p.plan}`} className={label}>Included minutes (empty for no cap)</label>
                <input
                  id={`minutes-${p.plan}`}
                  name="minutes"
                  type="number"
                  min={1}
                  max={1000000}
                  defaultValue={p.included_minutes ?? ""}
                  className={`${input} mt-1`}
                />
              </div>
              <div>
                <label htmlFor={`note-${p.plan}`} className={label}>Reason (kept in the audit trail)</label>
                <input id={`note-${p.plan}`} name="note" required minLength={3} maxLength={500} className={`${input} mt-1`} />
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4" />
                <span>I want to change the included minutes for this plan.</span>
              </label>
              <SubmitButton className={btn} pendingText="Saving...">Save</SubmitButton>
            </form>
          ))}
        </div>
      )}
    </section>
  );
}
