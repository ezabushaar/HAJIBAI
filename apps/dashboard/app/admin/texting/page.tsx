import { adminCheckRegistration, adminDeclineRegistration, adminFileRegistration } from "@/app/actions/texting";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, panel } from "@/components/ui";
import { formatEin, formProblems } from "@/lib/core/text-registration";
import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { config } from "@/lib/server/env";
import { listRegistrations } from "@/lib/server/text-registration";

export const metadata = { title: "Texting registrations" };

const LABEL: Record<string, string> = {
  draft: "Draft (business still filling in)",
  requested: "Waiting for your approval",
  filing: "Filing",
  carrier_review: "Filed, carrier review",
  approved: "Approved, texting on",
  rejected: "Rejected",
  failed: "Filing failed",
};

// HAJIB staff: each business's texting registration. Approving files it with Telnyx under the
// business's own name, which Telnyx charges for. Nothing is filed without a click here.
export default async function Texting({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  await requirePlatformAdmin();
  if (!config().textingFeature) notFound();
  const sp = await searchParams;
  const rows = await listRegistrations();
  const waiting = rows.filter((r) => r.status === "requested");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Texting registrations</h1>
      <p className="max-w-2xl text-sm text-neutral-600">
        Approve and file sends the business&apos;s brand to Telnyx (a paid registration). Once the carrier registry verifies the brand, the next status check files the campaign (also paid) and attaches the business&apos;s number. Texting turns on for that business when carriers approve.
      </p>
      {sp.done ? <p role="status" className="text-sm text-mint-ink">{sp.done === "filed" ? "Filed with Telnyx." : "Request declined. Nothing was filed."}</p> : null}
      {sp.error ? <p role="alert" className="text-sm text-danger-text">Not filed: {sp.error.replaceAll("_", " ")}.</p> : null}
      <p className="text-sm font-medium">{waiting.length} waiting for approval</p>
      {rows.length === 0 ? <p className="text-sm text-neutral-600">No registrations yet.</p> : null}
      {rows.map((r) => {
        const problems = formProblems(r);
        return (
          <div key={r.organization_id} className={`${panel} space-y-2 p-4 text-sm`}>
            <p className="font-semibold">{r.org_name || r.organization_id} · {LABEL[r.status] ?? r.status}</p>
            <p>{r.legal_name} ({r.entity_type.replaceAll("_", " ").toLowerCase()}) · EIN <span className="font-mono">{formatEin(r.ein)}</span> · {r.vertical}</p>
            <p>{r.street}, {r.city}, {r.state} {r.postal} · {r.contact_email} · {r.contact_phone} {r.website ? `· ${r.website}` : ""}</p>
            {r.brand_id ? <p className="font-mono text-xs">Brand {r.brand_id}{r.campaign_id ? ` · Campaign ${r.campaign_id}` : ""}</p> : null}
            {r.approved_by_email ? <p className="text-xs text-neutral-600">Handled by {r.approved_by_email}</p> : null}
            {r.reason ? <p className="text-danger-text">{r.reason}</p> : null}
            {problems.length ? <p className="text-danger-text">Fix before filing: {problems.join(", ")}</p> : null}
            <div className="flex flex-wrap items-end gap-2">
              {r.status === "requested" && !problems.length ? (
                <form action={adminFileRegistration}>
                  <input type="hidden" name="org" value={r.organization_id} />
                  <SubmitButton className={btn} pendingText="Filing...">Approve and file</SubmitButton>
                </form>
              ) : null}
              {r.status === "requested" ? (
                <form action={adminDeclineRegistration} className="flex items-end gap-2">
                  <input type="hidden" name="org" value={r.organization_id} />
                  <input name="reason" aria-label="Reason sent to the business" placeholder="Reason sent to the business" maxLength={300} className={`${input} w-72`} />
                  <SubmitButton className={btnSmall} pendingText="Declining...">Decline</SubmitButton>
                </form>
              ) : null}
              {r.status === "carrier_review" ? (
                <form action={adminCheckRegistration}>
                  <input type="hidden" name="org" value={r.organization_id} />
                  <SubmitButton className={btnSmall} pendingText="Checking...">Check status</SubmitButton>
                </form>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
