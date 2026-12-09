import "server-only";
import type { CrmAccount, CrmNote, Feature, PlatformSettings } from "../core/admin-tools";
import { serverDbReady, type Loaded } from "./admin";
import { adminDb } from "./admin-db";

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const noDb = () => fail("The server database key is not set.");
// A table that does not exist yet means the admin tools migration has not been run.
const why = (message: string) =>
  /does not exist|schema cache/i.test(message) ? "The admin tools database update (0012_admin_tools.sql) has not been run yet." : message;

// ---- CRM ---------------------------------------------------------------------------------------

export async function loadCrmAccounts(): Promise<Loaded<Map<string, CrmAccount>>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb().from("crm_accounts").select("*").limit(10000);
  if (error) return fail(why(error.message));
  return { ok: true, data: new Map((data as CrmAccount[]).map((c) => [c.organization_id, c])) };
}

export async function loadCrmAccount(org: string): Promise<Loaded<CrmAccount | null>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb().from("crm_accounts").select("*").eq("organization_id", org).maybeSingle();
  if (error) return fail(why(error.message));
  return { ok: true, data: (data as CrmAccount | null) ?? null };
}

export async function loadCrmNotes(org: string): Promise<Loaded<CrmNote[]>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb()
    .from("crm_notes").select("*").eq("organization_id", org).order("created_at", { ascending: false }).limit(200);
  if (error) return fail(why(error.message));
  return { ok: true, data: data as CrmNote[] };
}

export type OpenTask = CrmNote & { org_name: string };

export async function loadOpenTasks(): Promise<Loaded<OpenTask[]>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb()
    .from("crm_notes")
    .select("*, organizations(name)")
    .eq("kind", "task")
    .is("done_at", null)
    .order("due_on", { ascending: true, nullsFirst: false })
    .limit(500);
  if (error) return fail(why(error.message));
  return {
    ok: true,
    data: (data as Array<CrmNote & { organizations: { name: string } | null }>).map(({ organizations, ...n }) => ({
      ...n,
      org_name: organizations?.name ?? "(deleted)",
    })),
  };
}

// ---- Settings, features, admins ------------------------------------------------------------------

export async function loadSettings(): Promise<Loaded<PlatformSettings>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb().from("platform_settings").select("*").maybeSingle();
  if (error) return fail(why(error.message));
  if (!data) return fail("The settings row is missing.");
  return { ok: true, data: data as PlatformSettings };
}

export async function loadDisabledFeatures(org: string): Promise<Loaded<Feature[]>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb().from("organization_features").select("disabled").eq("organization_id", org).maybeSingle();
  if (error) return fail(why(error.message));
  return { ok: true, data: ((data?.disabled as Feature[] | undefined) ?? []) };
}

export type StaffAdmin = { email: string; added_by: string; note: string; created_at: string; role?: string };

export async function loadStaffAdmins(): Promise<Loaded<StaffAdmin[]>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb().from("platform_admins").select("*").order("created_at");
  if (error) return fail(why(error.message));
  return { ok: true, data: data as StaffAdmin[] };
}

// ---- Users ---------------------------------------------------------------------------------------

export type UserNote = { id: number; author_email: string; body: string; created_at: string };

export async function loadUserNotes(userId: string): Promise<Loaded<UserNote[]>> {
  if (!serverDbReady()) return noDb();
  const { data, error } = await adminDb()
    .from("admin_user_notes")
    .select("id, author_email, body, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return fail(why(error.message));
  return { ok: true, data: (data ?? []) as UserNote[] };
}

export type AdminUser = {
  id: string;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  banned_until: string | null;
  orgs: Array<{ id: string; name: string; role: string }>;
};

export const MAX_USERS = 1000;

// Up to MAX_USERS sign-in accounts from the auth service, with the organizations each belongs to.
export async function loadUsers(): Promise<Loaded<{ users: AdminUser[]; capped: boolean }>> {
  if (!serverDbReady()) return noDb();
  const db = adminDb();
  const [u, m] = await Promise.all([
    db.auth.admin.listUsers({ page: 1, perPage: MAX_USERS }),
    db.from("memberships").select("user_id, role, organization_id, organizations(name)").limit(20000),
  ]);
  if (u.error) return fail(`Auth: ${u.error.message}`);
  if (m.error) return fail(m.error.message);
  const byUser = new Map<string, AdminUser["orgs"]>();
  for (const row of m.data as unknown as Array<{ user_id: string; role: string; organization_id: string; organizations: { name: string } | null }>) {
    const list = byUser.get(row.user_id) ?? [];
    list.push({ id: row.organization_id, name: row.organizations?.name ?? "(deleted)", role: row.role });
    byUser.set(row.user_id, list);
  }
  const users = u.data.users.map((x) => ({
    id: x.id,
    email: x.email ?? null,
    created_at: x.created_at,
    last_sign_in_at: x.last_sign_in_at ?? null,
    banned_until: (x as { banned_until?: string | null }).banned_until ?? null,
    orgs: byUser.get(x.id) ?? [],
  }));
  users.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { ok: true, data: { users, capped: u.data.users.length >= MAX_USERS } };
}

export async function loadUser(id: string): Promise<Loaded<AdminUser | null>> {
  if (!serverDbReady()) return noDb();
  const db = adminDb();
  const [u, m] = await Promise.all([
    db.auth.admin.getUserById(id),
    db.from("memberships").select("role, organization_id, organizations(name)").eq("user_id", id),
  ]);
  if (u.error) return /not found/i.test(u.error.message) ? { ok: true, data: null } : fail(`Auth: ${u.error.message}`);
  if (m.error) return fail(m.error.message);
  const x = u.data.user;
  return {
    ok: true,
    data: {
      id: x.id,
      email: x.email ?? null,
      created_at: x.created_at,
      last_sign_in_at: x.last_sign_in_at ?? null,
      banned_until: (x as { banned_until?: string | null }).banned_until ?? null,
      orgs: (m.data as unknown as Array<{ role: string; organization_id: string; organizations: { name: string } | null }>).map((r) => ({
        id: r.organization_id,
        name: r.organizations?.name ?? "(deleted)",
        role: r.role,
      })),
    },
  };
}

// ---- Activity ------------------------------------------------------------------------------------

export type ActivityRow = {
  id: number;
  organization_id: string | null;
  org_name: string | null;
  actor_user_id: string | null;
  actor_email: string | null;
  action: string;
  detail: Record<string, unknown>;
  created_at: string;
};

export const ACTIVITY_PAGE = 50;

export async function loadActivity(f: { who: "all" | "staff" | "customers"; org: string | null; page: number }): Promise<
  Loaded<{ rows: ActivityRow[]; total: number }>
> {
  if (!serverDbReady()) return noDb();
  const db = adminDb();
  let q = db
    .from("audit_events")
    .select("id, organization_id, actor_user_id, action, detail, created_at, organizations(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (f.who === "staff") q = q.like("action", "admin.%");
  if (f.who === "customers") q = q.not("action", "like", "admin.%");
  if (f.org) q = q.eq("organization_id", f.org);
  const from = (f.page - 1) * ACTIVITY_PAGE;
  const { data, error, count } = await q.range(from, from + ACTIVITY_PAGE - 1);
  if (error) return fail(error.message);
  const rows = data as unknown as Array<Omit<ActivityRow, "org_name" | "actor_email"> & { organizations: { name: string } | null }>;
  const ids = [...new Set(rows.map((r) => r.actor_user_id).filter((x): x is string => !!x))];
  const emails = new Map<string, string>();
  await Promise.all(
    ids.slice(0, 50).map(async (uid) => {
      try {
        const { data: u } = await db.auth.admin.getUserById(uid);
        if (u.user?.email) emails.set(uid, u.user.email);
      } catch {
        // Shown as the id, never guessed.
      }
    }),
  );
  return {
    ok: true,
    data: {
      total: count ?? rows.length,
      rows: rows.map(({ organizations, ...r }) => ({
        ...r,
        org_name: organizations?.name ?? null,
        actor_email: r.actor_user_id ? (emails.get(r.actor_user_id) ?? null) : null,
      })),
    },
  };
}

// Owner emails per organization, for the CSV export.
export async function loadOwnerEmails(): Promise<Loaded<Map<string, string[]>>> {
  const res = await loadUsers();
  if (!res.ok) return res;
  const out = new Map<string, string[]>();
  for (const u of res.data.users) for (const o of u.orgs) {
    if (o.role !== "owner" || !u.email) continue;
    out.set(o.id, [...(out.get(o.id) ?? []), u.email]);
  }
  return { ok: true, data: out };
}
