import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addUserNote, setUserLogin } from "@/app/actions/admin-tools";
import { Confirm, Reason, ResultNotice, when } from "@/components/admin/form-bits";
import { SignInLinkForm } from "@/components/admin/sign-in-link";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnDanger, input, label, link, mono, overline, pill } from "@/components/ui";
import { UUID_RE } from "@/lib/core/admin";
import { isLoginDisabled, roleLabel } from "@/lib/core/admin-tools";
import { platformAdminRole, requireAdmin } from "@/lib/server/admin";
import { loadUser, loadUserNotes } from "@/lib/server/admin-tools";
import { card } from "@/components/admin/kit";

export const metadata: Metadata = { title: "User" };
export const dynamic = "force-dynamic";

export default async function AdminUser({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user: me } = await requireAdmin();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const sp = await searchParams;
  const res = await loadUser(id);
  if (!res.ok) {
    return (
      <main className="space-y-4">
        <Link className={link} href="/admin/users">All users</Link>
        <Notice tone="bad">This user could not be loaded: {res.reason}</Notice>
      </main>
    );
  }
  if (!res.data) notFound();
  const u = res.data;
  const [role, notes] = await Promise.all([platformAdminRole(u.email), loadUserNotes(u.id)]);
  const disabled = isLoginDisabled(u.banned_until);
  const self = u.id === me.id;

  return (
    <main className="space-y-6">
      <div>
        <Link className={link} href="/admin/users">All users</Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">{u.email ?? "No email"}</h1>
          {role ? <span className={pill.live}>{role === "owner" ? "Owner" : `${roleLabel(role)} admin`}</span> : null}
          {disabled ? <span className={pill.danger}>Login disabled</span> : null}
        </div>
        <p className={`${mono} mt-1 text-xs text-neutral-600`}>{u.id}</p>
      </div>
      <ResultNotice sp={sp} />

      <section className={`${card} p-4`}>
        <h2 className={overline}>Account</h2>
        <dl className="mt-2 grid grid-cols-[9rem_1fr] gap-y-1 text-sm">
          <dt className="text-neutral-600">Signed up</dt><dd>{when(u.created_at)}</dd>
          <dt className="text-neutral-600">Last sign-in</dt><dd>{when(u.last_sign_in_at)}</dd>
          <dt className="text-neutral-600">Login</dt><dd>{disabled ? `Disabled until ${when(u.banned_until)}` : "Allowed"}</dd>
          <dt className="text-neutral-600">Organizations</dt>
          <dd>
            {u.orgs.length ? u.orgs.map((o) => (
              <div key={o.id}><Link className={link} href={`/admin/orgs/${o.id}`}>{o.name}</Link> <span className="text-neutral-600">({o.role})</span></div>
            )) : "None yet"}
          </dd>
        </dl>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <form action={setUserLogin} className={`${card} space-y-3 p-4`}>
          <h2 className="font-medium">{disabled ? "Enable login" : "Disable login"}</h2>
          <input type="hidden" name="user" value={u.id} />
          <input type="hidden" name="login" value={disabled ? "on" : "off"} />
          {!disabled && (self || role) ? (
            <p className="text-sm text-neutral-600">{self ? "You cannot disable your own login." : "Platform admins cannot be disabled. Remove them as admin in Settings first."}</p>
          ) : (
            <>
              <p className="text-sm text-neutral-600">
                {disabled
                  ? "The person can sign in again. Their organization was not changed."
                  : "The person is signed out everywhere and cannot sign in. Their organization keeps running: suspend it on its page if calls should stop too."}
              </p>
              <Reason id="login-note" />
              <Confirm text={disabled ? `I want to let ${u.email ?? "this user"} sign in again.` : `I want to stop ${u.email ?? "this user"} from signing in.`} />
              <SubmitButton className={disabled ? btn : btnDanger} pendingText="Saving...">{disabled ? "Enable login" : "Disable login"}</SubmitButton>
            </>
          )}
        </form>
        <div className={`${card} space-y-3 p-4`}>
          <h2 className="font-medium">Sign-in link</h2>
          <p className="text-sm text-neutral-600">
            For someone whose sign-in email does not arrive. Nothing is sent: you get a one-time link to give them yourself. Do not open it: it signs in as them.
          </p>
          {disabled ? <p className="text-sm text-neutral-600">Enable the login first.</p> : <SignInLinkForm user={u.id} email={u.email ?? "this user"} />}
        </div>
      </section>

      <section id="notes" className="scroll-mt-6 space-y-3">
        <h2 className="font-medium">Staff notes</h2>
        <p className="text-sm text-neutral-600">Every platform admin sees these. The person does not.</p>
        <form action={addUserNote} className={`${card} space-y-3 p-4`}>
          <input type="hidden" name="user" value={u.id} />
          <label htmlFor="user-note" className={label}>Add a note</label>
          <textarea id="user-note" name="body" required maxLength={2000} rows={3} dir="auto" className={input} />
          <SubmitButton className={btn} pendingText="Saving...">Add note</SubmitButton>
        </form>
        {!notes.ok ? (
          <Notice tone="warn">Notes could not be loaded: {notes.reason}</Notice>
        ) : notes.data.length ? (
          <ul className={`${card} divide-y divide-neutral-100 text-sm`}>
            {notes.data.map((n) => (
              <li key={n.id} className="p-3">
                <p className="whitespace-pre-wrap" dir="auto">{n.body}</p>
                <p className="mt-1 text-xs text-neutral-600">{n.author_email}, {when(n.created_at)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">No notes yet.</p>
        )}
      </section>
    </main>
  );
}
