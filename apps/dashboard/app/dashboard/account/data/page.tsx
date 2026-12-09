import type { Metadata } from "next";
import { cancelDeletion, requestDeletion, saveRetention } from "@/app/actions/data";
import { Notice } from "@/components/notice";
import { PageHeader, Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnDanger, btnSmall, input, label, panel } from "@/components/ui";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your data" };

const DONE: Record<string, string> = {
  retention: "Saved. The daily clean-up applies it from tonight.",
  deletion: "Deletion requested. Your account and all its data will be deleted in 7 days unless you cancel.",
  kept: "Deletion canceled. Nothing will be deleted.",
};
const ERRORS: Record<string, string> = {
  role: "Only an owner or admin can change this.",
  owner: "Only the owner can delete the account.",
  days: "Keep data for 30 to 3650 days, or keep everything.",
  name: "Type the business name exactly as shown. Nothing was changed.",
  has_plan: "Cancel your plan on the Plan and billing page first. Deleting data does not stop a subscription.",
  has_number: "Your phone number must be released first. Contact us and we will release it, then you can delete the account.",
  failed: "That did not work. Try again.",
};
const CHOICES: Array<[string, string]> = [
  ["", "Keep everything"],
  ["30", "30 days"],
  ["90", "90 days"],
  ["180", "6 months"],
  ["365", "1 year"],
  ["730", "2 years"],
];

export default async function DataPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { data: settings } = await supabase.from("org_data_settings").select("retention_days, deletion_requested_at").maybeSingle();
  const manager = canManage(org.role);
  const owner = org.role === "owner";
  const days = settings?.retention_days == null ? "" : String(settings.retention_days);
  const deleteAt = settings?.deletion_requested_at ? new Date(Date.parse(settings.deletion_requested_at) + 7 * 86_400_000) : null;

  return (
    <div className="space-y-10">
      <PageHeader title="Your data">Download everything, choose how long calls are kept, or delete the account.</PageHeader>
      {sp.error ? <Notice tone="bad">{ERRORS[sp.error] ?? ERRORS.failed}</Notice> : sp.done && DONE[sp.done] ? <Notice tone="ok">{DONE[sp.done]}</Notice> : null}
      {deleteAt ? (
        <Notice tone="warn">
          This account and all its data will be deleted on {deleteAt.toLocaleDateString("en-US", { dateStyle: "long" })}.
          {owner ? " You can cancel until then below." : " Only the owner can cancel."}
        </Notice>
      ) : null}

      <Section id="export" title="Download everything" intro="One zip file with a spreadsheet each for calls, messages, contacts, answers, opening hours, settings and activity.">
        {manager ? (
          <a href="/dashboard/export/all" className={btn} download>Download zip</a>
        ) : (
          <p className="text-sm text-neutral-600">Only an owner or admin can download everything.</p>
        )}
      </Section>

      <Section id="retention" title="How long to keep calls and messages" intro="Older calls and messages are deleted once a day. Contacts, answers and settings are kept.">
        {manager ? (
          <form action={saveRetention} className={`${panel} flex flex-wrap items-end gap-3 p-5`}>
            <div>
              <label htmlFor="days" className={label}>Keep for</label>
              <select id="days" name="days" defaultValue={CHOICES.some(([v]) => v === days) ? days : ""} className={input}>
                {CHOICES.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
                {!CHOICES.some(([v]) => v === days) ? <option value={days}>{days} days</option> : null}
              </select>
            </div>
            <SubmitButton className={btn} pendingText="Saving...">Save</SubmitButton>
          </form>
        ) : (
          <p className="text-sm text-neutral-600">{days ? `Calls and messages are kept for ${days} days.` : "Everything is kept."} Only an owner or admin can change this.</p>
        )}
      </Section>

      <Section id="delete" title="Delete the account" intro="Deletes the organization, its calls, messages, contacts, answers and settings. You have 7 days to change your mind. Cancel your plan first; a phone number must be released by us first.">
        {!owner ? (
          <p className="text-sm text-neutral-600">Only the owner can delete the account.</p>
        ) : deleteAt ? (
          <form action={cancelDeletion}>
            <SubmitButton className={btn} pendingText="Saving...">Cancel the deletion</SubmitButton>
          </form>
        ) : (
          <form action={requestDeletion} className={`${panel} space-y-3 border-danger/40 p-5`}>
            <label htmlFor="confirm_name" className={label}>Type your business name to confirm: {org.name}</label>
            <input id="confirm_name" name="confirm_name" required autoComplete="off" className={input} />
            <SubmitButton className={btnDanger} pendingText="Saving...">Delete in 7 days</SubmitButton>
            <p className="text-xs text-neutral-600">Download your data first if you want a copy. After 7 days it cannot be brought back.</p>
          </form>
        )}
      </Section>
      <p className="text-xs text-neutral-600"><a href="/dashboard/account/activity" className={`${btnSmall}`}>See account activity</a></p>
    </div>
  );
}
