import type { Metadata } from "next";
import { addCallReason, blockNumber, removeCallReason, saveCallHandling, saveEmailAlerts, saveWebhook, unblockNumber } from "@/app/actions/settings";
import { FormError, SavedNote } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { integrationStatus } from "@/lib/server/env";

export const metadata: Metadata = { title: "Call settings" };

const languageChoice = (langs: string[] | null | undefined) =>
  langs?.length === 1 && (langs[0] === "en" || langs[0] === "ar") ? langs[0] : "both";

// Calls: how a call starts and ends, why people call, and who is never answered.
export default async function CallSettings({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const emailReady = integrationStatus().callEmails;
  const canEdit = canManage(org.role);
  const [cfg, blocked, reasons] = await Promise.all([
    supabase
      .from("receptionist_configs")
      .select("transcripts_enabled, silence_seconds, max_call_minutes, goodbye, after_hours_greeting, webhook_url, email_alerts, languages, vocabulary")
      .maybeSingle(),
    supabase.from("blocked_numbers").select("id, e164, note").order("created_at", { ascending: false }),
    supabase.from("call_reasons").select("id, title, instructions").order("position"),
  ]);
  const c = cfg.data;

  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} />
          <SavedNote code={sp.saved} />
        </div>
      ) : null}

      <Section id="handling" title="Call handling" intro="How calls start and end, and what is kept afterwards.">
        {canEdit && c ? (
          <form action={saveCallHandling} className={`${panel} max-w-2xl space-y-5 p-4 sm:p-5`}>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="transcripts_enabled" defaultChecked={!!c.transcripts_enabled} className="mt-1 h-4 w-4 accent-carbon" />
              <span>
                <span className="block text-sm font-medium">Keep transcripts and summaries</span>
                <span className="block text-xs text-slate">
                  Each call shows what was said and a short summary. Callers hear &quot;This call is transcribed.&quot; Audio is not recorded.
                </span>
              </span>
            </label>
            <div>
              <label htmlFor="after-hours" className={label}>Greeting while closed, optional</label>
              <input
                id="after-hours"
                name="after_hours_greeting"
                dir="auto"
                maxLength={500}
                defaultValue={c.after_hours_greeting ?? ""}
                placeholder="Thank you for calling. We are closed right now, but I can answer questions and take a message."
                className={`${input} mt-1`}
              />
              <p className="mt-1 text-xs text-slate">Used outside your opening hours. It must still say callers are speaking with an AI assistant.</p>
            </div>
            <div>
              <label htmlFor="languages" className={label}>Language</label>
              <select id="languages" name="languages" defaultValue={languageChoice(c.languages)} className={`${input} mt-1 w-auto`}>
                <option value="both">English and Arabic, following the caller</option>
                <option value="en">Always English</option>
                <option value="ar">Always Arabic</option>
              </select>
            </div>
            <div>
              <label htmlFor="vocabulary" className={label}>Words callers say, optional</label>
              <textarea
                id="vocabulary"
                name="vocabulary"
                dir="auto"
                rows={2}
                maxLength={1000}
                defaultValue={c.vocabulary ?? ""}
                placeholder="Product names, staff names, street names. One per line or separated by commas."
                className={`${input} mt-1`}
              />
              <p className="mt-1 text-xs text-slate">Helps the receptionist hear names it would not expect. Your business name and contact names are included already. The first 20 are used.</p>
            </div>
            <div>
              <label htmlFor="goodbye" className={label}>Goodbye</label>
              <input id="goodbye" name="goodbye" dir="auto" maxLength={300} defaultValue={c.goodbye ?? ""} placeholder="Thank you for calling. Goodbye." className={`${input} mt-1`} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="silence" className={label}>End the call after silence (seconds)</label>
                <input id="silence" name="silence_seconds" type="number" min={10} max={300} defaultValue={c.silence_seconds ?? 30} className={`${input} mt-1 w-32`} />
                <p className="mt-1 text-xs text-slate">It asks &quot;Are you still there?&quot; first.</p>
              </div>
              <div>
                <label htmlFor="max-minutes" className={label}>Longest call (minutes)</label>
                <input id="max-minutes" name="max_call_minutes" type="number" min={2} max={60} defaultValue={c.max_call_minutes ?? 15} className={`${input} mt-1 w-32`} />
                <p className="mt-1 text-xs text-slate">A warning is given one minute before.</p>
              </div>
            </div>
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save call handling</SubmitButton>
          </form>
        ) : c ? (
          <p className="text-sm text-neutral-600">Transcripts are {c.transcripts_enabled ? "on" : "off"}.</p>
        ) : null}
      </Section>

      <Section
        id="reasons"
        title="Call reasons"
        intro="Why people call and what the receptionist should ask each time. It asks the questions one at a time, then takes a message with the answers."
      >
        {reasons.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {reasons.data.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium" dir="auto">{r.title}</span>
                  <span className="block text-neutral-600" dir="auto">{r.instructions}</span>
                </span>
                {canEdit ? (
                  <form action={removeCallReason}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton className={btnSmall} pendingText="Removing...">Remove</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">
            No call reasons yet. Add the two or three things people call about most, like a booking or a price question.
          </p>
        )}
        {canEdit ? (
          <form action={addCallReason} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <label htmlFor="reason-title" className={label}>Reason</label>
              <input id="reason-title" name="title" dir="auto" required maxLength={80} placeholder="Nikah booking" className={`${input} mt-1`} />
            </div>
            <div className="min-w-0 flex-1 basis-64">
              <label htmlFor="reason-steps" className={label}>What to ask</label>
              <input
                id="reason-steps"
                name="instructions"
                dir="auto"
                required
                maxLength={1000}
                placeholder="Ask for both names, the preferred date and a callback number."
                className={`${input} mt-1`}
              />
            </div>
            <SubmitButton className={btnQuiet} pendingText="Adding...">Add reason</SubmitButton>
          </form>
        ) : null}
      </Section>

      <Section id="blocked" title="Blocked numbers" intro="Calls from these numbers are dropped without an answer and do not count toward your calls.">
        {blocked.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {blocked.data.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="font-mono tabular-nums">{formatPhone(b.e164)}</span>
                  {b.note ? <span className="text-neutral-600" dir="auto"> ({b.note})</span> : null}
                </span>
                {canEdit ? (
                  <form action={unblockNumber}>
                    <input type="hidden" name="id" value={b.id} />
                    <SubmitButton className={btnSmall} pendingText="Unblocking...">Unblock</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">No blocked numbers.</p>
        )}
        {canEdit ? (
          <form action={blockNumber} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <label htmlFor="block-number" className={label}>Phone number</label>
              <input id="block-number" name="number" required inputMode="tel" autoComplete="off" placeholder="(317) 555-0100" className={`${input} mt-1`} />
            </div>
            <div className="w-full sm:w-56">
              <label htmlFor="block-note" className={label}>Note, optional</label>
              <input id="block-note" name="note" dir="auto" maxLength={120} placeholder="Spam" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText="Blocking...">Block</SubmitButton>
          </form>
        ) : null}
      </Section>

      <Section id="emails" title="Email after each call" intro="A short email to the owners and admins after every call: who called, the summary, tags and a link to the call.">
        {canEdit && c ? (
          <form action={saveEmailAlerts} className="flex flex-wrap items-center gap-3">
            <span className={c.email_alerts === false ? pill.idle : pill.success}>{c.email_alerts === false ? "Off" : "On"}</span>
            <input type="hidden" name="email_alerts" value={c.email_alerts === false ? "1" : "0"} />
            <SubmitButton className={btnQuiet} pendingText="Saving...">{c.email_alerts === false ? "Turn on" : "Turn off"}</SubmitButton>
            {!emailReady ? <span className="text-sm text-slate">Email sending is not switched on for the platform yet.</span> : null}
          </form>
        ) : null}
      </Section>

      <Section id="integrations" title="Send calls to Zapier, Make or your own system" intro="After each call, a summary is sent to this web address: caller, length, tags, ended reason and the summary.">
        {canEdit && c ? (
          <form action={saveWebhook} className="flex max-w-2xl flex-wrap items-end gap-3">
            <div className="min-w-72 flex-1">
              <label htmlFor="webhook" className={label}>Web address (https)</label>
              <input id="webhook" name="webhook_url" type="url" inputMode="url" maxLength={500} defaultValue={c.webhook_url ?? ""} placeholder="https://hooks.zapier.com/hooks/catch/..." className={`${input} mt-1`} />
              <p className="mt-1 text-xs text-slate">In Zapier, choose &quot;Webhooks by Zapier&quot;, then &quot;Catch Hook&quot;, and paste its address here. Leave empty to turn it off.</p>
            </div>
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save</SubmitButton>
          </form>
        ) : null}
      </Section>
    </div>
  );
}
