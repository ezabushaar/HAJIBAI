import type { Metadata } from "next";
import Link from "next/link";
import {
  addClosure,
  addHours,
  removeClosure,
  removeHours,
  saveAbout,
  saveBasics,
  setTimezone,
  setVoice,
} from "@/app/actions/settings";
import { FormError } from "@/components/notice";
import { TimezoneSelect } from "@/components/timezone-select";
import { btn, btnAccent, btnQuiet, btnSmall, input, label, link, panel, pill } from "@/components/ui";
import { DEFAULT_VOICE, VOICES } from "@/lib/core/voices";
import { integrationStatus } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { VoicePreview } from "@/components/voice-preview";

export const metadata: Metadata = { title: "Receptionist" };

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const hhmm = (value: unknown) => String(value).slice(0, 5);
// Dates are stored as plain calendar days, so they are shown without shifting through a time zone.
const longDate = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  // Yesterday in UTC is still "today" somewhere, so nothing current is hidden by the cut-off.
  const since = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const [cfg, items, hours, closures, contacts] = await Promise.all([
    supabase.from("receptionist_configs").select("greeting, published, timezone, voice, about").maybeSingle(),
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", true),
    supabase.from("hours_windows").select("id, label, weekday, opens, closes").order("weekday").order("opens"),
    supabase.from("schedule_exceptions").select("id, label, on_date, closed, opens, closes, note").gte("on_date", since).order("on_date"),
    supabase.from("contacts").select("id, display_name, role_label"),
  ]);
  const schedules = [...new Set((hours.data ?? []).map((h) => String(h.label)))];
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const answering = integrationStatus().voiceServiceLive;
  const zones = Intl.supportedValuesOf("timeZone");
  return (
    <div className="space-y-10">
      <FormError code={sp.error} />

      <section>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Receptionist</h1>
          {!cfg.data?.published ? (
            <span className={pill.idle}>Draft</span>
          ) : answering ? (
            <span className={pill.live}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" />Live</span>
          ) : (
            <span className={pill.warning}>Approved, not answering yet</span>
          )}
        </div>
        <p className="mt-1 text-sm text-neutral-600">
          Callers only hear what you approved.{" "}
          {!cfg.data?.published
            ? "Nothing is answered until you approve and go live."
            : answering
              ? "Your receptionist is answering calls."
              : "The phone service is not switched on yet, so calls to your number are not answered."}
        </p>
        {canEdit ? (
          <form action={saveBasics} className="mt-4 space-y-2">
            <label htmlFor="greeting" className={label}>Greeting, spoken at the start of every call</label>
            <textarea id="greeting" name="greeting" defaultValue={cfg.data?.greeting ?? ""} rows={3} maxLength={500} required className={input} />
            <p className="text-xs text-neutral-600">It must tell callers they are speaking with an AI assistant.</p>
            <div className="flex flex-wrap gap-3 pt-2">
              {cfg.data?.published ? (
                <>
                  <button name="intent" value="live" className={btn}>Save changes</button>
                  <button name="intent" value="draft" className={btnQuiet}>Take offline</button>
                </>
              ) : (
                <>
                  <button name="intent" value="live" className={btnAccent}>Approve and go live</button>
                  <button name="intent" value="draft" className={btnQuiet}>Save as draft</button>
                </>
              )}
            </div>
          </form>
        ) : (
          <p className={`${panel} mt-4 p-3 text-sm`}>{cfg.data?.greeting}</p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Opening hours</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Times are in <span className="font-mono text-[13px] text-carbon">{cfg.data?.timezone ?? "no time zone yet"}</span>. With no hours
          listed, the receptionist tells callers it is not sure rather than guess.
        </p>
        {canEdit && cfg.data ? (
          <details className="mt-2 text-sm">
            <summary className={`${link} cursor-pointer`}>Change time zone</summary>
            <form action={setTimezone} className="mt-3 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="timezone" className={label}>Time zone</label>
                <TimezoneSelect zones={zones} initial={cfg.data.timezone} className={`${input} mt-1`} />
              </div>
              <button className={btnQuiet}>Save time zone</button>
            </form>
          </details>
        ) : null}
        {hours.data?.length ? (
          <ul className={`${panel} mt-3 divide-y divide-neutral-200 text-sm`}>
            {hours.data.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 p-3">
                <span>{DAYS[h.weekday]}, {hhmm(h.opens)} to {hhmm(h.closes)} <span className="text-neutral-600">({h.label})</span></span>
                {canEdit ? (
                  <form action={removeHours}>
                    <input type="hidden" name="id" value={h.id} />
                    <button className={btnSmall}>Remove</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {canEdit ? (
          <form action={addHours} className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="weekday" className={label}>Day</label>
              <select id="weekday" name="weekday" className={`${input} mt-1`}>
                {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="opens" className={label}>Opens</label>
              <input id="opens" name="opens" type="time" defaultValue="09:00" required className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="closes" className={label}>Closes</label>
              <input id="closes" name="closes" type="time" defaultValue="17:00" required className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="hours-label" className={label}>What is open</label>
              <input id="hours-label" name="label" placeholder="Office" maxLength={40} className={`${input} mt-1`} />
            </div>
            <button className={btnQuiet}>Add hours</button>
          </form>
        ) : null}

        <h3 className="mt-8 font-semibold">Closures and special days</h3>
        <p className="mt-1 text-sm text-neutral-600">
          A holiday, a short day, a stock count. On that date this replaces the regular hours, and callers are told.
        </p>
        {closures.data?.length ? (
          <ul className={`${panel} mt-3 divide-y divide-neutral-200 text-sm`}>
            {closures.data.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 p-3">
                <span>
                  {longDate(String(c.on_date))}: {c.closed ? "closed all day" : `open ${hhmm(c.opens)} to ${hhmm(c.closes)}`}
                  {c.note || c.label ? <span className="text-neutral-600"> ({[c.label, c.note].filter(Boolean).join(", ")})</span> : null}
                </span>
                {canEdit ? (
                  <form action={removeClosure}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className={btnSmall}>Remove</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {canEdit ? (
          <form action={addClosure} className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="on_date" className={label}>Date</label>
              <input id="on_date" name="on_date" type="date" min={since} required className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="kind" className={label}>That day</label>
              <select id="kind" name="kind" className={`${input} mt-1`}>
                <option value="closed">Closed all day</option>
                <option value="special">Open special hours</option>
              </select>
            </div>
            <div>
              <label htmlFor="special-opens" className={label}>Opens</label>
              <input id="special-opens" name="opens" type="time" defaultValue="09:00" className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="special-closes" className={label}>Closes</label>
              <input id="special-closes" name="closes" type="time" defaultValue="13:00" className={`${input} mt-1`} />
            </div>
            {schedules.length > 1 ? (
              <div>
                <label htmlFor="closure-label" className={label}>Applies to</label>
                <select id="closure-label" name="label" className={`${input} mt-1`}>
                  <option value="">Everything</option>
                  {schedules.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            ) : null}
            <div>
              <label htmlFor="closure-note" className={label}>Reason, optional</label>
              <input id="closure-note" name="note" placeholder="Holiday" maxLength={120} className={`${input} mt-1`} />
            </div>
            <button className={btnQuiet}>Add day</button>
            <p className="basis-full text-xs text-neutral-600">Opens and closes are used only for special hours.</p>
          </form>
        ) : null}
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Voice</h2>
        <p className="mt-1 text-sm text-neutral-600">The voice callers hear. Press play to hear a sample, then save the one you like.</p>
        {canEdit && cfg.data ? (
          <form action={setVoice} className="mt-3 space-y-3">
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">Voice</legend>
              {VOICES.map((v) => (
                <label key={v.key} className={`${panel} flex cursor-pointer items-start gap-3 p-3 has-checked:border-carbon`}>
                  <input type="radio" name="voice" value={v.key} defaultChecked={(cfg.data?.voice ?? DEFAULT_VOICE) === v.key} className="mt-1 h-4 w-4 accent-carbon" />
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{v.name}</span>
                    <span className="block text-xs text-slate">{v.note}</span>
                    <span className="mt-2 block"><VoicePreview voice={v.key} name={v.name} /></span>
                  </span>
                </label>
              ))}
            </fieldset>
            <button className={btnQuiet}>Save voice</button>
          </form>
        ) : (
          <p className="mt-2 text-sm">{VOICES.find((v) => v.key === cfg.data?.voice)?.name ?? "Jacqueline"}</p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">About your business</h2>
        <p className="mt-1 text-sm text-neutral-600">
          A few sentences in your own words: what you do and who you serve. The receptionist uses this to describe you, so write only what is true.
        </p>
        {canEdit && cfg.data ? (
          <form action={saveAbout} className="mt-3 space-y-2">
            <label htmlFor="about" className="sr-only">About your business</label>
            <textarea id="about" name="about" defaultValue={cfg.data.about ?? ""} rows={3} maxLength={1200} placeholder="We are a family-run wholesale distributor serving convenience stores across Indiana since 2012." className={input} />
            <button className={btnQuiet}>Save description</button>
          </form>
        ) : cfg.data?.about ? (
          <p className={`${panel} mt-3 p-3 text-sm`}>{cfg.data.about}</p>
        ) : null}
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Knowledge</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Answers, your website and notes live on their own page.{" "}
          <span className="font-mono text-[13px] text-carbon">{items.count ?? 0}</span> approved so far.{" "}
          <Link href="/dashboard/knowledge" className={link}>Open Knowledge</Link>
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Reaching your staff</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Live transfer to a person is not available yet. The receptionist takes a message with a callback number, and you find it under Messages.
        </p>
        {contacts.data?.length ? (
          <ul className="mt-2 text-sm">
            {contacts.data.map((c) => <li key={c.id}>{c.display_name}{c.role_label ? ` (${c.role_label})` : ""}</li>)}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
