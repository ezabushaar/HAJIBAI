import type { Metadata } from "next";
import { addAnswer, addHours, approveAnswer, removeAnswer, removeHours, saveBasics } from "@/app/actions/settings";
import { FormError } from "@/components/notice";
import { btn, btnAccent, btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Receptionist" };

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  const [cfg, items, hours, contacts] = await Promise.all([
    supabase.from("receptionist_configs").select("greeting, published, timezone").maybeSingle(),
    supabase.from("knowledge_items").select("id, question, answer, approved").order("updated_at", { ascending: false }),
    supabase.from("hours_windows").select("id, label, weekday, opens, closes").order("weekday").order("opens"),
    supabase.from("contacts").select("id, display_name, role_label"),
  ]);
  return (
    <div className="space-y-10">
      <FormError code={sp.error} />

      <section>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Receptionist</h1>
          {cfg.data?.published ? (
            <span className={pill.live}><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" />Live</span>
          ) : (
            <span className={pill.idle}>Draft</span>
          )}
        </div>
        <p className="mt-1 text-sm text-neutral-600">
          Callers only hear what you approved. {cfg.data?.published ? "Your receptionist is answering calls." : "Nothing is answered until you approve and go live."}
        </p>
        {canEdit ? (
          <form action={saveBasics} className="mt-4 space-y-2">
            <label htmlFor="greeting" className={label}>Greeting, spoken at the start of every call</label>
            <textarea id="greeting" name="greeting" defaultValue={cfg.data?.greeting ?? ""} rows={3} maxLength={500} required className={input} />
            <p className="text-xs text-neutral-600">It must tell callers they are speaking with an AI assistant.</p>
            <div className="flex flex-wrap gap-3 pt-2">
              {cfg.data?.published ? (
                <>
                  <button name="intent" value="live" className={btn}>Save and stay live</button>
                  <button name="intent" value="draft" className={btnQuiet}>Save and take offline</button>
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
          Time zone: {cfg.data?.timezone ?? "not set"}. With no hours listed, the receptionist tells callers it is not sure rather than guess.
        </p>
        {hours.data?.length ? (
          <ul className={`${panel} mt-3 divide-y divide-neutral-200 text-sm`}>
            {hours.data.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 p-3">
                <span>{DAYS[h.weekday]}, {String(h.opens).slice(0, 5)} to {String(h.closes).slice(0, 5)} <span className="text-neutral-600">({h.label})</span></span>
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
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-tight">Approved answers</h2>
        <p className="mt-1 text-sm text-neutral-600">The receptionist answers only from this list, and only from the ones marked approved.</p>
        <ul className="mt-3 space-y-2">
          {items.data?.map((i) => (
            <li key={i.id} className={`${panel} p-3 text-sm`}>
              <div className="font-medium">{i.question}</div>
              <div className="mt-1 text-neutral-600">{i.answer}</div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className={i.approved ? "text-success-text" : "text-warning-text"}>{i.approved ? "Approved" : "Waiting for approval"}</span>
                {canEdit ? (
                  <>
                    <form action={approveAnswer}>
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="approve" value={i.approved ? "0" : "1"} />
                      <button className={btnSmall}>{i.approved ? "Withdraw approval" : "Approve"}</button>
                    </form>
                    <form action={removeAnswer}>
                      <input type="hidden" name="id" value={i.id} />
                      <button className={btnSmall}>Delete</button>
                    </form>
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {canEdit ? (
          <form action={addAnswer} className="mt-3 space-y-2">
            <label htmlFor="question" className={label}>Add a question callers ask</label>
            <input id="question" name="question" required maxLength={300} placeholder="Where are you located?" className={input} />
            <label htmlFor="answer" className="sr-only">Answer</label>
            <textarea id="answer" name="answer" required maxLength={1000} rows={2} placeholder="The answer you want callers to hear" className={input} />
            <button className={btnQuiet}>Add answer</button>
          </form>
        ) : null}
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-tight">Reaching your staff</h2>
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
