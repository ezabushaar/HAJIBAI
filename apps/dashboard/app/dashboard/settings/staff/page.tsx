import type { Metadata } from "next";
import Link from "next/link";
import { addRule, addStaff, removeRule, removeStaff, setStaffState } from "@/app/actions/staff";
import { FormError, SavedNote } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { FALLBACKS } from "@/lib/core/staff";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Staff and knowledge" };

type Person = { id: string; display_name: string; role_label: string; phone_e164: string | null; active: boolean; approved: boolean };
type Rule = { id: string; intent: string; priority: number; contact_ids: string[]; hours_label: string | null; fallback: keyof typeof FALLBACKS };

export default async function Staff({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  const [items, waiting, contacts, rules, windows] = await Promise.all([
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", true),
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", false),
    supabase.from("contacts").select("id, display_name, role_label, phone_e164, active, approved").order("display_name"),
    supabase.from("routing_rules").select("id, intent, priority, contact_ids, hours_label, fallback").order("intent").order("priority"),
    supabase.from("hours_windows").select("label"),
  ]);
  const people = (contacts.data ?? []) as Person[];
  const names = new Map(people.map((p) => [p.id, p.display_name]));
  const schedules = [...new Set((windows.data ?? []).map((w) => String(w.label)))];
  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} />
          <SavedNote code={sp.saved} />
        </div>
      ) : null}
      <Section
        id="staff"
        title="People who take transferred calls"
        intro="Only people marked Agreed are ever tried, and their numbers are never read to callers. Live transfer needs the phone line to dial out, which is not switched on yet: until then the receptionist takes a message and you find it under Messages."
      >
        {people.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-medium" dir="auto">{p.display_name}</span>
                  {p.role_label ? <span className="text-neutral-600" dir="auto"> ({p.role_label})</span> : null}
                  {p.phone_e164 ? <span className="block font-mono text-xs tabular-nums text-neutral-600">{formatPhone(p.phone_e164)}</span> : null}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className={p.approved ? pill.success : pill.warning}>{p.approved ? "Agreed" : "Not agreed yet"}</span>
                  {!p.active ? <span className={pill.idle}>Paused</span> : null}
                  {canEdit ? (
                    <>
                      <form action={setStaffState}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="field" value="approved" />
                        <input type="hidden" name="value" value={String(!p.approved)} />
                        <SubmitButton className={btnSmall} pendingText="Saving...">{p.approved ? "Mark not agreed" : "Mark agreed"}</SubmitButton>
                      </form>
                      <form action={setStaffState}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="field" value="active" />
                        <input type="hidden" name="value" value={String(!p.active)} />
                        <SubmitButton className={btnSmall} pendingText="Saving...">{p.active ? "Pause" : "Resume"}</SubmitButton>
                      </form>
                      <form action={removeStaff}>
                        <input type="hidden" name="id" value={p.id} />
                        <SubmitButton className={btnSmall} pendingText="Removing...">Remove</SubmitButton>
                      </form>
                    </>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">No one yet.</p>
        )}
        {canEdit ? (
          <form action={addStaff} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 basis-40">
              <label htmlFor="staff-name" className={label}>Name</label>
              <input id="staff-name" name="display_name" dir="auto" required maxLength={80} placeholder="Sara" className={`${input} mt-1`} />
            </div>
            <div className="min-w-0 flex-1 basis-40">
              <label htmlFor="staff-role" className={label}>Role, optional</label>
              <input id="staff-role" name="role_label" dir="auto" maxLength={80} placeholder="Sales" className={`${input} mt-1`} />
            </div>
            <div className="w-44">
              <label htmlFor="staff-phone" className={label}>Phone</label>
              <input id="staff-phone" name="phone" type="tel" required placeholder="(317) 555-0123" className={`${input} mt-1`} />
            </div>
            <label className="flex items-center gap-2 pb-2 text-xs text-slate">
              <input type="checkbox" name="approved" className="h-4 w-4 accent-carbon" />
              They agreed to take calls
            </label>
            <SubmitButton className={btnQuiet} pendingText="Adding...">Add person</SubmitButton>
          </form>
        ) : null}
      </Section>

      <Section
        id="rules"
        title="Transfer rules"
        intro="Who is tried for which reason, and when. Rules for the same reason are tried in order; a rule tied to a schedule only applies while that schedule is open. Add a schedule like evening on the Hours page for time-of-day rules."
      >
        {rules.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {(rules.data as Rule[]).map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {r.intent} <span className="font-normal text-slate">(order {r.priority})</span>
                  </span>
                  <span className="block text-neutral-600" dir="auto">
                    {r.contact_ids.map((id) => names.get(id) ?? "Removed person").join(", ")}, {r.hours_label ? `while ${r.hours_label} is open` : "any time"}.
                  </span>
                  <span className="block text-xs text-slate">If no one answers: {FALLBACKS[r.fallback] ?? r.fallback}.</span>
                </span>
                {canEdit ? (
                  <form action={removeRule}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton className={btnSmall} pendingText="Removing...">Remove</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">No rules yet. Without one, the receptionist takes a message.</p>
        )}
        {canEdit && people.length ? (
          <form action={addRule} className={`${panel} mt-4 max-w-2xl space-y-4 p-4`}>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="rule-intent" className={label}>Reason</label>
                <input id="rule-intent" name="intent" required maxLength={40} placeholder="general, sales, wholesale orders" className={`${input} mt-1`} />
              </div>
              <div>
                <label htmlFor="rule-priority" className={label}>Order</label>
                <input id="rule-priority" name="priority" type="number" min={1} max={99} defaultValue={1} className={`${input} mt-1 w-24`} />
              </div>
            </div>
            <fieldset>
              <legend className={label}>Who to try</legend>
              <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {people.map((p) => (
                  <label key={p.id} className="flex items-center gap-2">
                    <input type="checkbox" name="contact" value={p.id} className="h-4 w-4 accent-carbon" />
                    <span dir="auto">{p.display_name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rule-hours" className={label}>When</label>
                <select id="rule-hours" name="hours" className={`${input} mt-1`}>
                  <option value="">Any time</option>
                  {schedules.map((s) => <option key={s} value={s}>While {s} is open</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="rule-fallback" className={label}>If no one answers</label>
                <select id="rule-fallback" name="fallback" className={`${input} mt-1`}>
                  {Object.entries(FALLBACKS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                </select>
              </div>
            </div>
            <SubmitButton className={btnQuiet} pendingText="Adding...">Add rule</SubmitButton>
          </form>
        ) : null}
        <Link href="/dashboard/messages" className={`${btnQuiet} mt-4`}>Open Messages</Link>
      </Section>

      <Section id="knowledge" title="Knowledge" intro="Answers, your website and notes live on their own page. The receptionist only uses what you approved.">
        <div className={`${panel} flex flex-wrap items-center justify-between gap-4 p-4`}>
          <dl className="flex gap-8">
            <div>
              <dt className="text-xs text-slate">Approved</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{items.count ?? 0}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate">Waiting for you</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{waiting.count ?? 0}</dd>
            </div>
          </dl>
          <Link href="/dashboard/knowledge" className={btnQuiet}>Open Knowledge</Link>
        </div>
      </Section>
    </div>
  );
}
