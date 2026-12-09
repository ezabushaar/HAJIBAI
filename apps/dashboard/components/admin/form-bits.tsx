import { Notice } from "@/components/notice";
import { input, label } from "@/components/ui";

// Messages the admin tools send back through the address bar.
const DONE: Record<string, string> = {
  crm: "CRM card saved.",
  note: "Added to the timeline.",
  task_done: "Task marked done.",
  task_open: "Task opened again.",
  features: "Features saved. The change is in the audit trail.",
  settings: "Settings saved. The change is in the activity feed.",
  cost: "Cost rate saved. The change is in the activity feed.",
  cost_removed: "Cost rate removed. The change is in the activity feed.",
  admin_added: "Admin added. They can open the panel the next time they load a page.",
  admin_removed: "Admin removed.",
  role_changed: "Role changed. It applies from their next page load.",
  bulk: "Organizations updated. Each change is in its audit trail.",
  user_note: "Note added.",
  disabled: "Login disabled and signed out everywhere. The account and its data are kept.",
  enabled: "Login enabled again.",
};

const ERRORS: Record<string, string> = {
  role: "Your staff role does not allow this change. Ask an owner. Nothing was changed.",
  rate: "Too many changes in a short time. Wait a minute and try again. Nothing was changed.",
  confirm: "Tick the confirmation box first. Nothing was changed.",
  confirm_name_paying: "This is a paying customer: type the organization's name exactly. Nothing was changed.",
  none_picked: "Tick at least one organization first.",
  too_many: "Pick at most 200 organizations at a time.",
  bulk_input: "Pick a stage, a sales owner email, or clear the owner. Nothing was changed.",
  note: "Give a reason of 3 to 500 characters. It is kept in the audit trail. Nothing was changed.",
  stage: "Pick a sales stage.",
  owner: "The sales owner must be an email address.",
  date: "Check the date.",
  tags: "Up to 10 tags of up to 30 characters each, separated by commas.",
  too_long: "A field is too long. Contact name and source take 120 characters, phone 40.",
  body: "Write 1 to 4000 characters.",
  due_not_task: "Only a task has a due date.",
  trial_days: "Trial length must be 1 to 90 days.",
  trial_calls: "Trial calls must be 1 to 10000.",
  announcement: "The announcement takes up to 300 characters.",
  email: "That is not an email address.",
  already_owner: "That person is already an owner (named in PLATFORM_ADMIN_EMAILS).",
  already_admin: "That person is already an admin.",
  owner_only: "Only an owner named in PLATFORM_ADMIN_EMAILS can add or remove admins.",
  self: "You cannot disable your own login.",
  is_admin: "This person is a platform admin. Remove them as admin first.",
  input: "That request was not valid. Nothing was changed.",
  state: "Nothing to change: it is already set that way.",
  not_found: "Not found. It may have been deleted.",
  no_db: "The server database key is not set.",
  cost: "Give the cost a name (2 to 80 characters), a type, and an amount of 0 or more in US dollars. Nothing was changed.",
  failed: "That did not save. Nothing was changed. Try again.",
};

export function ResultNotice({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const done = typeof sp.done === "string" ? DONE[sp.done] : undefined;
  const error = typeof sp.error === "string" ? (ERRORS[sp.error] ?? ERRORS.failed) : undefined;
  if (error) return <Notice tone="bad">{error}</Notice>;
  if (done) return <Notice tone="ok">{done}</Notice>;
  return null;
}

export function Confirm({ text }: { text: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4" />
      <span>{text}</span>
    </label>
  );
}

export function Reason({ id }: { id: string }) {
  return (
    <div>
      <label htmlFor={id} className={label}>Reason (kept in the audit trail)</label>
      <input id={id} name="note" required minLength={3} maxLength={500} className={`${input} mt-1`} />
    </div>
  );
}

export const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" }) + " UTC" : "never";

export const day = (d: string | null | undefined) =>
  d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }) : "none";
