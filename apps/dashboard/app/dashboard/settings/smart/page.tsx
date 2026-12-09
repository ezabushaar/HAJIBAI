import type { Metadata } from "next";
import { saveSmart } from "@/app/actions/settings";
import { FormError, SavedNote } from "@/components/notice";
import { CallMe } from "@/components/call-me";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, input, label, panel, pill } from "@/components/ui";
import { integrationStatus } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Smart features" };

function Card({ id, title, status, children, intro }: { id: string; title: string; status?: React.ReactNode; intro: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className={`${panel} scroll-mt-20 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-t`} className="text-[17px] font-semibold tracking-[-0.015em]">{title}</h2>
        {status}
      </div>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-600">{intro}</p>
      {children ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}

const On = ({ on }: { on: boolean }) => <span className={on ? pill.success : pill.idle}>{on ? "On" : "Off"}</span>;

function Toggle({ card, name, on, canEdit }: { card: string; name: string; on: boolean; canEdit: boolean }) {
  if (!canEdit) return null;
  return (
    <form action={saveSmart}>
      <input type="hidden" name="card" value={card} />
      <input type="hidden" name={name} value={on ? "0" : "1"} />
      <SubmitButton className={on ? btnQuiet : btn} pendingText="Saving...">{on ? "Turn off" : "Turn on"}</SubmitButton>
    </form>
  );
}

// The things that set HAJIB apart, each in its own card with one clear switch.
export default async function SmartFeatures({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  const { data: c } = await supabase
    .from("receptionist_configs")
    .select("live_listen, morning_briefing, orders_enabled, order_instructions, prayer_city, prayer_country, job_value_cents, close_rate, persona")
    .maybeSingle();
  const emails = integrationStatus().callEmails;
  if (!c) return <p className="text-sm text-neutral-600">Finish setting up your receptionist first.</p>;

  return (
    <div className="space-y-5">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} />
          <SavedNote code={sp.saved} />
        </div>
      ) : null}

      <Card
        id="callme"
        title="Have your receptionist call you"
        intro="Hear exactly what a caller hears. Your receptionist rings your phone from your business number and talks to you like a customer. Up to 5 test calls a day, 3 minutes each, not added to your calls."
      >
        {canEdit ? <CallMe /> : <p className="text-sm text-neutral-600">Ask an owner or admin to run a test call.</p>}
      </Card>

      <Card
        id="honest"
        title="Always honest about being an AI"
        status={<span className={pill.live}>Always on</span>}
        intro="Your receptionist tells callers it is an AI assistant in its first sentence, and never pretends to be a person. If your greeting does not already say so, it adds a short line. Callers trust it more when they know up front."
      />

      <Card
        id="upset"
        title="Calm with upset callers"
        status={<span className={pill.live}>Always on</span>}
        intro="When a caller is upset or wants a refund, the receptionist stops selling, apologizes once, lets them explain, and promises nothing it cannot keep. It takes the details as an urgent message tagged Upset caller, and you get the email right away."
      />

      <Card
        id="listen"
        title="Listen live and take over"
        status={<On on={!!c.live_listen} />}
        intro="See calls as they happen on Home. Tap Listen to hear the call, or Take over to step in yourself: the receptionist says it is connecting the caller to the team and hands over. While this is on, callers hear that the call may be monitored."
      >
        <Toggle card="listen" name="live_listen" on={!!c.live_listen} canEdit={canEdit} />
      </Card>

      <Card
        id="briefing"
        title="Morning briefing"
        status={<On on={!!c.morning_briefing} />}
        intro={
          <>
            Each morning after 7, an email with yesterday&apos;s calls, leads, orders and upset callers, and everyone still waiting for a call back.
            {!emails ? " Email sending is not switched on for the platform yet." : ""}
          </>
        }
      >
        <Toggle card="briefing" name="morning_briefing" on={!!c.morning_briefing} canEdit={canEdit} />
      </Card>

      <Card
        id="revenue"
        title="What HAJIB earns you"
        status={c.job_value_cents && c.close_rate ? <span className={pill.success}>Set</span> : <span className={pill.idle}>Not set</span>}
        intro="Enter your own numbers and Home shows an estimate of the revenue from leads your receptionist caught: leads times your close rate times your average sale. It is always labeled an estimate."
      >
        {canEdit ? (
          <form action={saveSmart} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="card" value="revenue" />
            <div className="w-40">
              <label htmlFor="job_value" className={label}>Average sale ($)</label>
              <input id="job_value" name="job_value" inputMode="decimal" defaultValue={c.job_value_cents ? String(c.job_value_cents / 100) : ""} placeholder="250" className={`${input} mt-1`} />
            </div>
            <div className="w-40">
              <label htmlFor="close_rate" className={label}>Leads that buy (%)</label>
              <input id="close_rate" name="close_rate" type="number" min={0} max={100} defaultValue={c.close_rate || ""} placeholder="30" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save</SubmitButton>
          </form>
        ) : null}
      </Card>

      <Card
        id="orders"
        title="Take phone orders"
        status={<On on={!!c.orders_enabled} />}
        intro="For restaurants, shops, and distributors taking reorders from their customers. The receptionist checks items and prices against your approved knowledge, reads the order back, and saves it in Messages marked Order for your team to confirm. It never invents an item or a price."
      >
        {canEdit ? (
          <form action={saveSmart} className="max-w-2xl space-y-3">
            <input type="hidden" name="card" value="orders" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="orders_enabled" value="1" defaultChecked={!!c.orders_enabled} className="h-4 w-4 accent-carbon" />
              Take orders on the phone
            </label>
            <div>
              <label htmlFor="order_instructions" className={label}>Notes for orders, optional</label>
              <textarea
                id="order_instructions"
                name="order_instructions"
                rows={3}
                maxLength={1500}
                dir="auto"
                defaultValue={c.order_instructions ?? ""}
                placeholder="Pickup only. Orders are ready in about 20 minutes. No orders after 9 pm."
                className={`${input} mt-1`}
              />
              <p className="mt-1 text-xs text-slate">Put your menu and prices in Knowledge so the receptionist can check them.</p>
            </div>
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save</SubmitButton>
          </form>
        ) : null}
      </Card>

      <Card
        id="prayer"
        title="Prayer times for masjids"
        status={c.prayer_city ? <span className={pill.success}>{c.prayer_city}</span> : <span className={pill.idle}>Not set</span>}
        intro={
          <>
            Callers ask &quot;when is Maghrib today?&quot; all day. Enter your city and the receptionist answers with the calculated adhan times for any date, and points to your own schedule for iqama.
            {c.persona !== "masjid" ? " Works with any personality, made for the Masjid one." : ""}
          </>
        }
      >
        {canEdit ? (
          <form action={saveSmart} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="card" value="prayer" />
            <div className="w-48">
              <label htmlFor="prayer_city" className={label}>City</label>
              <input id="prayer_city" name="prayer_city" maxLength={80} defaultValue={c.prayer_city ?? ""} placeholder="Indianapolis" className={`${input} mt-1`} />
            </div>
            <div className="w-48">
              <label htmlFor="prayer_country" className={label}>Country</label>
              <input id="prayer_country" name="prayer_country" maxLength={80} defaultValue={c.prayer_country ?? ""} placeholder="United States" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save</SubmitButton>
          </form>
        ) : null}
        <p className="mt-2 text-xs text-slate">Leave the city empty to turn this off.</p>
      </Card>
    </div>
  );
}
