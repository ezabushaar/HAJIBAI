import type { Metadata } from "next";
import { addRecipient, removeRecipient, updateRecipient } from "@/app/actions/notifications";
import { FormError, Notice, SavedNote } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { MAX_RECIPIENTS } from "@/lib/core/notify";
import { formatPhone } from "@/lib/core/phone";
import { integrationStatus } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notification settings" };

const STATUS: Record<string, { text: string; cls: string }> = {
  pending: { text: "Waiting", cls: pill.idle },
  sending: { text: "Sending", cls: pill.idle },
  sent: { text: "Sent", cls: pill.success },
  would_send: { text: "Not sent (sending is off)", cls: pill.warning },
  failed: { text: "Failed", cls: pill.danger },
};

const show = (channel: string, address: string) => (channel === "sms" ? formatPhone(address) : address);

// Notifications: who hears about a new caller message right away, by email or text.
export default async function NotificationSettings({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  const status = integrationStatus();
  const [recipients, recent] = await Promise.all([
    supabase.from("notification_recipients").select("id, channel, address, enabled, urgent_only").order("created_at"),
    supabase
      .from("notification_outbox")
      .select("id, channel, address, status, attempts, created_at, last_error")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const list = recipients.data ?? [];

  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} />
          <SavedNote code={sp.saved} />
        </div>
      ) : null}

      {!status.realOutbound ? (
        <Notice tone="warn">
          Sending is switched off for now. New messages are still listed under Messages, and the log below shows what would have been sent.
        </Notice>
      ) : null}

      <Section
        id="recipients"
        title="Who is told about new messages"
        intro="When a caller leaves a message, these people get an email or a text with the caller's name, number, reason and a link to the message."
      >
        {list.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium">{r.channel === "sms" ? "Text" : "Email"}</span>
                  <span className={r.channel === "sms" ? "font-mono tabular-nums" : ""}>{show(r.channel, r.address)}</span>
                  {!r.enabled ? <span className={`${pill.idle} ml-2`}>Off</span> : r.urgent_only ? <span className={`${pill.warning} ml-2`}>Urgent only</span> : null}
                </span>
                {canEdit ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <form action={updateRecipient} className="flex items-center gap-3">
                      <input type="hidden" name="id" value={r.id} />
                      <label className="flex items-center gap-1.5 text-[13px]">
                        <input type="checkbox" name="enabled" defaultChecked={r.enabled} className="h-4 w-4 accent-carbon" />
                        On
                      </label>
                      <label className="flex items-center gap-1.5 text-[13px]">
                        <input type="checkbox" name="urgent_only" defaultChecked={r.urgent_only} className="h-4 w-4 accent-carbon" />
                        Urgent only
                      </label>
                      <SubmitButton className={btnSmall} pendingText="Saving...">Save</SubmitButton>
                    </form>
                    <form action={removeRecipient}>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton className={btnSmall} pendingText="Removing...">Remove</SubmitButton>
                    </form>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">Nobody is told yet. New messages only appear under Messages until you add someone here.</p>
        )}
        {canEdit && list.length < MAX_RECIPIENTS ? (
          <form action={addRecipient} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-36">
              <label htmlFor="notify-channel" className={label}>How</label>
              <select id="notify-channel" name="channel" defaultValue="email" className={`${input} mt-1`}>
                <option value="email">Email</option>
                <option value="sms">Text message</option>
              </select>
            </div>
            <div className="min-w-0 flex-1 basis-64">
              <label htmlFor="notify-address" className={label}>Email address or mobile number</label>
              <input
                id="notify-address"
                name="address"
                required
                maxLength={254}
                autoComplete="off"
                placeholder="frontdesk@example.com or (317) 555-0100"
                className={`${input} mt-1`}
              />
            </div>
            <label className="flex h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="urgent_only" className="h-4 w-4 accent-carbon" />
              Urgent only
            </label>
            <SubmitButton className={btnQuiet} pendingText="Adding...">Add</SubmitButton>
          </form>
        ) : canEdit ? (
          <p className="mt-4 text-sm text-neutral-600">You have the most people allowed ({MAX_RECIPIENTS}). Remove one to add another.</p>
        ) : null}
      </Section>

      <Section id="log" title="Recent notifications" intro="The last 10 notifications and what happened to each.">
        {recent.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {recent.data.map((n) => {
              const s = STATUS[n.status] ?? STATUS.pending!;
              return (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className={n.channel === "sms" ? "font-mono tabular-nums" : ""}>{show(n.channel, n.address)}</span>
                    {n.status === "failed" && n.last_error ? <span className="block text-xs text-neutral-600">{n.last_error}</span> : null}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={s.cls}>{s.text}</span>
                    <time className="text-xs text-neutral-600" dateTime={n.created_at}>
                      {new Date(n.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </time>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">No notifications yet.</p>
        )}
      </Section>
    </div>
  );
}
