import Link from "next/link";
import { addCrmNote, saveCrm, setTaskDone } from "@/app/actions/admin-tools";
import { day, when } from "@/components/admin/form-bits";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, label, overline, pill } from "@/components/ui";
import { dueState, NOTE_KINDS, STAGES, type CrmAccount, type CrmNote } from "@/lib/core/admin-tools";
import { card } from "@/components/admin/kit";

export const DUE_PILL = { overdue: pill.danger, today: pill.warning, soon: pill.idle, later: pill.idle, none: pill.idle } as const;
export const DUE_TEXT = { overdue: "Overdue", today: "Today", soon: "This week", later: "Later", none: "No date" } as const;

// The CRM card and the timeline for one organization, on its admin page.
export function CrmPanel({ org, account, notes, now }: { org: string; account: CrmAccount | null; notes: CrmNote[]; now: number }) {
  const tasks = notes.filter((n) => n.kind === "task" && !n.done_at);
  const due = dueState(account?.next_follow_up, now);
  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <form action={saveCrm} className={`${card} space-y-3 p-4`}>
        <input type="hidden" name="org" value={org} />
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Sales card</h3>
          {account?.next_follow_up ? <span className={DUE_PILL[due]}>Follow up: {DUE_TEXT[due]}</span> : null}
        </div>
        <div>
          <label htmlFor="crm-stage" className={label}>Stage</label>
          <select id="crm-stage" name="stage" defaultValue={account?.stage ?? "lead"} className={`${input} mt-1`}>
            {STAGES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="crm-owner" className={label}>Sales owner</label>
            <input id="crm-owner" name="owner_email" type="email" defaultValue={account?.owner_email ?? ""} placeholder="email" className={`${input} mt-1`} />
          </div>
          <div>
            <label htmlFor="crm-follow" className={label}>Next follow-up</label>
            <input id="crm-follow" name="next_follow_up" type="date" defaultValue={account?.next_follow_up ?? ""} className={`${input} mt-1`} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="crm-contact" className={label}>Contact name</label>
            <input id="crm-contact" name="contact_name" maxLength={120} defaultValue={account?.contact_name ?? ""} className={`${input} mt-1`} />
          </div>
          <div>
            <label htmlFor="crm-phone" className={label}>Contact phone</label>
            <input id="crm-phone" name="contact_phone" maxLength={40} defaultValue={account?.contact_phone ?? ""} className={`${input} mt-1`} />
          </div>
        </div>
        <div>
          <label htmlFor="crm-source" className={label}>Source</label>
          <input id="crm-source" name="source" maxLength={120} defaultValue={account?.source ?? ""} placeholder="Referral, Google, event..." className={`${input} mt-1`} />
        </div>
        <div>
          <label htmlFor="crm-tags" className={label}>Tags, separated by commas</label>
          <input id="crm-tags" name="tags" defaultValue={account?.tags.join(", ") ?? ""} className={`${input} mt-1`} />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-neutral-600">{account ? `Updated ${when(account.updated_at)}` : "No card yet."}</span>
          <SubmitButton className={btn} pendingText="Saving...">Save card</SubmitButton>
        </div>
      </form>

      <div className="space-y-4">
        <form action={addCrmNote} className={`${card} space-y-3 p-4`}>
          <input type="hidden" name="org" value={org} />
          <h3 className="font-medium">Add to the timeline</h3>
          <div className="grid gap-3 sm:grid-cols-[9rem_1fr_10rem]">
            <div>
              <label htmlFor="note-kind" className={label}>Type</label>
              <select id="note-kind" name="kind" defaultValue="note" className={`${input} mt-1`}>
                {NOTE_KINDS.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="note-body" className={label}>What happened, or what to do</label>
              <textarea id="note-body" name="body" required maxLength={4000} rows={2} className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="note-due" className={label}>Due (tasks only)</label>
              <input id="note-due" name="due_on" type="date" className={`${input} mt-1`} />
            </div>
          </div>
          <SubmitButton className={btn} pendingText="Adding...">Add</SubmitButton>
        </form>

        {tasks.length ? (
          <div className={`${card} p-4`}>
            <h3 className={overline}>Open tasks</h3>
            <ul className="mt-2 space-y-2">
              {tasks.map((t) => <TaskLine key={t.id} task={t} org={org} now={now} />)}
            </ul>
          </div>
        ) : null}

        <div className={`${card} p-4`}>
          <h3 className={overline}>Timeline</h3>
          {notes.length ? (
            <ul className="mt-2 divide-y divide-neutral-100">
              {notes.map((n) => (
                <li key={n.id} className="py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
                    <span className={pill.idle}>{NOTE_KINDS.find(([k]) => k === n.kind)?.[1]}</span>
                    <span>{when(n.created_at)}</span>
                    <span>by {n.author_email}</span>
                    {n.kind === "task" ? <span>{n.done_at ? `done ${when(n.done_at)}` : `due ${day(n.due_on)}`}</span> : null}
                  </div>
                  <p className={`mt-1 whitespace-pre-wrap ${n.done_at ? "text-neutral-500 line-through" : ""}`}>{n.body}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-neutral-600">Nothing yet. Log calls, emails and meetings here.</p>}
        </div>
      </div>
    </div>
  );
}

export function TaskLine({ task, org, now, from, orgName }: { task: CrmNote; org: string; now: number; from?: "crm"; orgName?: string }) {
  const due = dueState(task.due_on, now);
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 text-sm">
      <div className="min-w-0 flex-1">
        {orgName ? <Link href={`/admin/orgs/${org}#crm`} className="font-medium hover:underline">{orgName}: </Link> : null}
        <span className="whitespace-pre-wrap">{task.body}</span>
        <div className="mt-0.5 flex gap-2 text-xs text-neutral-600">
          <span className={DUE_PILL[due]}>{task.due_on ? `${DUE_TEXT[due]}, ${day(task.due_on)}` : "No date"}</span>
          <span>{task.author_email}</span>
        </div>
      </div>
      <form action={setTaskDone}>
        <input type="hidden" name="org" value={org} />
        <input type="hidden" name="task" value={task.id} />
        <input type="hidden" name="done" value="yes" />
        {from ? <input type="hidden" name="from" value={from} /> : null}
        <SubmitButton className={btnSmall} pendingText="...">Done</SubmitButton>
      </form>
    </li>
  );
}
