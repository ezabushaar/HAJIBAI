import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/notice";
import { link, pill } from "@/components/ui";
import { HEALTH_RULES, healthGroups, stageLabel } from "@/lib/core/admin-tools";
import { loadOrgRows, requirePlatformAdmin } from "@/lib/server/admin";
import { loadCrmAccounts } from "@/lib/server/admin-tools";
import { card } from "@/components/admin/kit";

export const metadata: Metadata = { title: "Health" };
export const dynamic = "force-dynamic";

export default async function AdminHealth() {
  await requirePlatformAdmin();
  const now = Date.now();
  const [res, crmRes] = await Promise.all([loadOrgRows(30), loadCrmAccounts()]);
  const groups = res.ok ? healthGroups(res.data, now) : [];
  const crm = crmRes.ok ? crmRes.data : new Map();
  const flagged = new Set(groups.flatMap((g) => g.items.map((i) => i.row.organization_id))).size;

  return (
    <main className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Health</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Customers who may need a person to look at them, most urgent first. Worked out from billing, the trial, the phone line and calls.
        </p>
      </div>
      {!res.ok ? <Notice tone="bad">Organizations could not be loaded: {res.reason}</Notice> : (
        <p className="text-sm" aria-live="polite">
          {flagged ? `${flagged} of ${res.data.length} organizations need attention.` : `All ${res.data.length} organizations look fine.`}
        </p>
      )}

      {groups.map((g) => (
        <section key={g.key}>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{g.label} <span className="text-sm font-normal text-neutral-600">({g.items.length})</span></h2>
          <ul className={`${card} mt-2 divide-y divide-neutral-100 text-sm`}>
            {g.items.map(({ row, flag }) => (
              <li key={row.organization_id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div>
                  <Link className={`${link} font-medium`} href={`/admin/orgs/${row.organization_id}`}>{row.name}</Link>
                  <div className="text-xs text-neutral-600">{flag.detail}</div>
                </div>
                <div className="flex items-center gap-2 text-xs text-neutral-600">
                  <span>Stage: {stageLabel(crm.get(row.organization_id)?.stage)}</span>
                  <span className={flag.tone === "danger" ? pill.danger : pill.warning}>{flag.label}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className={`${card} p-4 text-sm text-neutral-700`}>
        <h2 className="font-medium text-carbon">What the flags mean</h2>
        <ul className="mt-2 list-disc space-y-1 ps-5">
          <li>Payment problem: the Stripe subscription is past due, unpaid or incomplete.</li>
          <li>Trial ended: the free trial ran out of days or calls and the customer does not pay.</li>
          <li>Trial ending soon: {HEALTH_RULES.trialEndingDays} days or fewer, or {HEALTH_RULES.trialEndingCalls} calls or fewer, left.</li>
          <li>Cancels at period end: the customer cancelled in Stripe and is still paying until the period ends.</li>
          <li>Not live yet: signed up {HEALTH_RULES.notLiveAfterDays} or more days ago and still has no number or no approved greeting.</li>
          <li>No calls lately: live, but no call in {HEALTH_RULES.quietDays} days.</li>
        </ul>
      </section>
    </main>
  );
}
