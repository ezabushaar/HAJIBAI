import type { Metadata } from "next";
import { isStaffRole, roleLabel, type AdminRole } from "@/lib/core/admin-tools";
import Link from "next/link";
import { when } from "@/components/admin/form-bits";
import { Notice } from "@/components/notice";
import { btn, btnQuiet, input, label, link, pill } from "@/components/ui";
import { isLoginDisabled } from "@/lib/core/admin-tools";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { loadStaffAdmins, loadUsers, MAX_USERS } from "@/lib/server/admin-tools";
import { config } from "@/lib/server/env";
import { card } from "@/components/admin/kit";

export const metadata: Metadata = { title: "Users" };
export const dynamic = "force-dynamic";

export default async function AdminUsers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase().slice(0, 100) : "";
  const show = sp.show === "disabled" || sp.show === "no_org" || sp.show === "admins" ? sp.show : "all";
  const now = Date.now();
  const [res, staffRes] = await Promise.all([loadUsers(), loadStaffAdmins()]);
  const users = res.ok ? res.data.users : [];
  const ownerEmails = new Set(config().adminEmails);
  const staffRoles = new Map((staffRes.ok ? staffRes.data : []).map((a): [string, AdminRole] => [a.email, isStaffRole(a.role) ? a.role : "staff"]));
  const roleOf = (email: string | null) => {
    const e = (email ?? "").toLowerCase();
    return ownerEmails.has(e) ? "owner" : (staffRoles.get(e) ?? null);
  };
  const roles = new Map(users.map((u) => [u.id, roleOf(u.email)]));
  const shown = users.filter((u) => {
    if (show === "disabled" && !isLoginDisabled(u.banned_until, now)) return false;
    if (show === "no_org" && u.orgs.length) return false;
    if (show === "admins" && !roles.get(u.id)) return false;
    if (!q) return true;
    return (u.email ?? "").toLowerCase().includes(q) || u.id === q || u.orgs.some((o) => o.name.toLowerCase().includes(q));
  });

  return (
    <main className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Users</h1>
        <p className="mt-1 text-sm text-neutral-600">Everyone who can sign in, with the organizations they belong to.</p>
      </div>
      <form method="get" role="search" className={`${card} grid gap-3 p-4 sm:grid-cols-[1fr_12rem_auto]`}>
        <div>
          <label htmlFor="q" className={label}>Search</label>
          <input id="q" name="q" defaultValue={q} maxLength={100} placeholder="Email, id or organization" className={`${input} mt-1`} />
        </div>
        <div>
          <label htmlFor="show" className={label}>Show</label>
          <select id="show" name="show" defaultValue={show} className={`${input} mt-1`}>
            <option value="all">Everyone</option>
            <option value="disabled">Login disabled</option>
            <option value="no_org">No organization yet</option>
            <option value="admins">Platform admins</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button className={btn}>Filter</button>
          <Link href="/admin/users" className={btnQuiet}>Clear</Link>
        </div>
      </form>

      {!res.ok ? <Notice tone="bad">Users could not be loaded: {res.reason}</Notice> : (
        <p className="text-sm text-neutral-600" aria-live="polite">
          {shown.length} of {users.length} users{res.data.capped ? `. Only the first ${MAX_USERS} are listed.` : ""}
        </p>
      )}

      {shown.length ? (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-25 text-[11px] uppercase tracking-[0.06em] text-neutral-500">
              <tr>{["Email", "Organizations", "Signed up", "Last sign-in", "Login"].map((h) => <th key={h} scope="col" className="p-3 font-medium whitespace-nowrap">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {shown.map((u) => {
                const role = roles.get(u.id);
                return (
                  <tr key={u.id} className="align-top">
                    <td className="p-3">
                      <Link className={`${link} font-medium`} href={`/admin/users/${u.id}`}>{u.email ?? u.id}</Link>
                      {role ? <span className={`${pill.live} ms-2`}>{role === "owner" ? "Owner" : `${roleLabel(role)} admin`}</span> : null}
                    </td>
                    <td className="p-3">
                      {u.orgs.length ? u.orgs.map((o) => (
                        <div key={o.id}><Link className={link} href={`/admin/orgs/${o.id}`}>{o.name}</Link> <span className="text-xs text-neutral-600">{o.role}</span></div>
                      )) : <span className="text-neutral-600">None</span>}
                    </td>
                    <td className="p-3 whitespace-nowrap">{when(u.created_at)}</td>
                    <td className="p-3 whitespace-nowrap">{when(u.last_sign_in_at)}</td>
                    <td className="p-3">{isLoginDisabled(u.banned_until, now) ? <span className={pill.danger}>Disabled</span> : <span className={pill.success}>Allowed</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : res.ok ? <p className="text-neutral-600">No user matches.</p> : null}
    </main>
  );
}
