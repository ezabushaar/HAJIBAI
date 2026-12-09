import type { Metadata } from "next";
import { addAdmin, removeAdmin, saveSettings, setAdminRole } from "@/app/actions/admin-tools";
import { isStaffRole, roleLabel, STAFF_ROLES } from "@/lib/core/admin-tools";
import { Confirm, Reason, ResultNotice, when } from "@/components/admin/form-bits";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnDanger, input, label, overline, pill } from "@/components/ui";
import { requireAdmin } from "@/lib/server/admin";
import { loadSettings, loadStaffAdmins } from "@/lib/server/admin-tools";
import { config } from "@/lib/server/env";
import { card } from "@/components/admin/kit";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function AdminSettings({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireAdmin();
  const sp = await searchParams;
  const [res, adminsRes] = await Promise.all([loadSettings(), loadStaffAdmins()]);
  const owners = config().adminEmails;

  return (
    <main className="space-y-8">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Settings</h1>
        <p className="mt-1 text-sm text-neutral-600">Platform-wide choices. Every save asks for a reason and appears in the activity feed.</p>
      </div>
      <ResultNotice sp={sp} />

      {!res.ok ? <Notice tone="bad">Settings could not be loaded: {res.reason}</Notice> : (
        <form action={saveSettings} className={`${card} space-y-5 p-5`}>
          <section>
            <h2 className="font-medium">New signups</h2>
            <label className="mt-2 flex items-start gap-2 text-sm">
              <input type="checkbox" name="signups_open" defaultChecked={res.data.signups_open} className="mt-0.5 size-4" />
              <span>Signups are open. When off, new people cannot create an account or an organization. People who already have one still sign in.</span>
            </label>
          </section>
          <section>
            <h2 className="font-medium">Free trial for new organizations</h2>
            <p className="text-sm text-neutral-600">Applies to organizations created from now on. Existing trials keep their dates; extend them on the customer&apos;s page.</p>
            <div className="mt-2 grid max-w-md grid-cols-2 gap-3">
              <div>
                <label htmlFor="trial-days" className={label}>Days (1 to 90)</label>
                <input id="trial-days" name="trial_days" type="number" min={1} max={90} required defaultValue={res.data.default_trial_days} className={`${input} mt-1`} />
              </div>
              <div>
                <label htmlFor="trial-calls" className={label}>Calls (1 to 10000)</label>
                <input id="trial-calls" name="trial_calls" type="number" min={1} max={10000} required defaultValue={res.data.default_trial_calls} className={`${input} mt-1`} />
              </div>
            </div>
          </section>
          <section>
            <h2 className="font-medium">Announcement</h2>
            <p className="text-sm text-neutral-600">Shown at the top of every customer&apos;s dashboard. Leave empty to show nothing.</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_10rem]">
              <div>
                <label htmlFor="announce" className={label}>Text (up to 300 characters)</label>
                <input id="announce" name="announcement" maxLength={300} defaultValue={res.data.announcement} className={`${input} mt-1`} />
              </div>
              <div>
                <label htmlFor="tone" className={label}>Style</label>
                <select id="tone" name="announcement_tone" defaultValue={res.data.announcement_tone} className={`${input} mt-1`}>
                  <option value="info">Information</option>
                  <option value="warning">Warning</option>
                </select>
              </div>
            </div>
          </section>
          <div className="max-w-md space-y-3 border-t border-neutral-200 pt-4">
            <Reason id="settings-note" />
            <Confirm text="I want to change these platform settings for every customer." />
            <SubmitButton className={btn} pendingText="Saving...">Save settings</SubmitButton>
            <p className="text-xs text-neutral-600">Last saved {when(res.data.updated_at)}.</p>
          </div>
        </form>
      )}

      <section id="admins" className="scroll-mt-6 space-y-3">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Platform admins</h2>
        <p className="text-sm text-neutral-600">
          Owners are named in the PLATFORM_ADMIN_EMAILS setting on the server and can only be changed there. Owners add staff here and give each one a role:
          {STAFF_ROLES.map(([key, name, what]) => <span key={key}> <strong className="font-medium text-carbon">{name}</strong>: {what.toLowerCase()}.</span>)}
        </p>
        <ul className={`${card} divide-y divide-neutral-100 text-sm`}>
          {owners.map((e) => (
            <li key={e} className="flex items-center justify-between gap-2 p-3"><span>{e}</span><span className={pill.live}>Owner</span></li>
          ))}
          {adminsRes.ok ? adminsRes.data.map((a) => (
            <li key={a.email} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div>
                <div>{a.email} <span className={`${pill.idle} ms-1`}>{roleLabel(isStaffRole(a.role) ? a.role : "staff")}</span></div>
                <div className="text-xs text-neutral-600">Added by {a.added_by}, {when(a.created_at)}{a.note ? `. ${a.note}` : ""}</div>
              </div>
              {role === "owner" ? (
                <details className="w-full sm:w-auto">
                  <summary className="cursor-pointer text-sm">Change role</summary>
                  <form action={setAdminRole} className="mt-2 space-y-2">
                    <input type="hidden" name="email" value={a.email} />
                    <label htmlFor={`role-${a.email}`} className={label}>Role</label>
                    <select id={`role-${a.email}`} name="role" defaultValue={isStaffRole(a.role) ? a.role : "staff"} className={input}>
                      {STAFF_ROLES.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
                    </select>
                    <Reason id={`ro-${a.email}`} />
                    <Confirm text={`I want to change what ${a.email} may do.`} />
                    <SubmitButton className={btn} pendingText="Saving...">Save role</SubmitButton>
                  </form>
                </details>
              ) : null}
              {role === "owner" ? (
                <details className="w-full sm:w-auto">
                  <summary className="cursor-pointer text-sm text-danger-text">Remove</summary>
                  <form action={removeAdmin} className="mt-2 space-y-2">
                    <input type="hidden" name="email" value={a.email} />
                    <Reason id={`rm-${a.email}`} />
                    <Confirm text={`I want to remove ${a.email} as admin.`} />
                    <SubmitButton className={btnDanger} pendingText="Removing...">Remove admin</SubmitButton>
                  </form>
                </details>
              ) : null}
            </li>
          )) : <li className="p-3"><Notice tone="bad">Staff admins could not be loaded: {adminsRes.reason}</Notice></li>}
        </ul>
        {role === "owner" ? (
          <form action={addAdmin} className={`${card} max-w-md space-y-3 p-4`}>
            <h3 className={overline}>Add a staff admin</h3>
            <div>
              <label htmlFor="admin-email" className={label}>Email they sign in with</label>
              <input id="admin-email" name="email" type="email" required maxLength={254} className={`${input} mt-1`} />
            </div>
            <Reason id="admin-note" />
            <Confirm text="This person may see every customer's account and change it." />
            <SubmitButton className={btn} pendingText="Adding...">Add admin</SubmitButton>
          </form>
        ) : <p className="text-sm text-neutral-600">Only an owner can add or remove admins.</p>}
      </section>
    </main>
  );
}
