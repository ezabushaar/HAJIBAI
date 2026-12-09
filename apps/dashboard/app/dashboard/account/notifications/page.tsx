import type { Metadata } from "next";
import { saveNotifications } from "@/app/actions/notify";
import { Notice } from "@/components/notice";
import { PageHeader, Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btn, panel } from "@/components/ui";
import { CALL_EMAIL, CALL_EMAIL_LABELS, defaultCallEmail, isCallEmail } from "@/lib/core/notify-prefs";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notifications" };

const HINTS: Record<string, string> = {
  every: "A short email with who called, when, and what they wanted.",
  urgent: "Only when the receptionist tags a call as urgent.",
  none: "You still see every call in the dashboard.",
};

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, org, user } = await requireOrg();
  const [{ data: prefs }, { data: cfg }] = await Promise.all([
    supabase.from("notification_prefs").select("call_email, daily_digest").eq("organization_id", org.id).eq("user_id", user.id).maybeSingle(),
    supabase.from("receptionist_configs").select("email_alerts").eq("organization_id", org.id).maybeSingle(),
  ]);
  const current = isCallEmail(prefs?.call_email) ? prefs.call_email : defaultCallEmail(org.role);

  return (
    <div className="space-y-10">
      <PageHeader title="Notifications">Choose the emails you get. These settings are yours alone; each teammate chooses their own.</PageHeader>
      {sp.error ? <Notice tone="bad">That did not save. Try again.</Notice> : sp.done ? <Notice tone="ok">Saved.</Notice> : null}
      {cfg?.email_alerts === false ? (
        <Notice tone="warn">Call emails are switched off for the whole organization in Call handling, so none are sent until an owner or admin turns them back on.</Notice>
      ) : null}
      <form action={saveNotifications} className="space-y-10">
        <Section id="calls" title="Call emails" intro={`Sent to ${user.email ?? "your sign-in email"}.`}>
          <fieldset className={`${panel} divide-y divide-neutral-100`}>
            <legend className="sr-only">Call emails</legend>
            {CALL_EMAIL.map((v) => (
              <label key={v} className="flex cursor-pointer items-start gap-3 px-5 py-4">
                <input type="radio" name="call_email" value={v} defaultChecked={current === v} className="mt-1 accent-teal-600" />
                <span>
                  <span className="block text-sm font-medium">{CALL_EMAIL_LABELS[v]}</span>
                  <span className="block text-sm text-neutral-600">{HINTS[v]}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </Section>
        <Section id="digest" title="Daily summary" intro="One email a day with the number of calls and urgent calls in the last 24 hours, and messages still waiting.">
          <label className={`${panel} flex cursor-pointer items-center gap-3 px-5 py-4`}>
            <input type="checkbox" name="daily_digest" value="1" defaultChecked={!!prefs?.daily_digest} className="accent-teal-600" />
            <span className="text-sm font-medium">Send me the daily summary</span>
          </label>
        </Section>
        <SubmitButton className={btn} pendingText="Saving...">Save</SubmitButton>
      </form>
    </div>
  );
}
