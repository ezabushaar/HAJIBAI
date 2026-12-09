import "server-only";
import { usageView, type UsageRow, type UsageView } from "../core/usage";
import { serverDbReady, type Loaded } from "./admin";
import { adminDb } from "./admin-db";

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

// Minutes used this period for every organization, keyed by organization id.
export async function loadUsageRows(): Promise<Loaded<Map<string, UsageView>>> {
  if (!serverDbReady()) return fail("The server database key is not set.");
  const { data, error } = await adminDb().rpc("admin_usage_rows");
  if (error) return fail(error.message);
  const map = new Map<string, UsageView>();
  for (const r of (data ?? []) as Array<UsageRow & { organization_id: string }>) {
    const v = usageView(r);
    if (v) map.set(r.organization_id, v);
  }
  return { ok: true, data: map };
}

export type OrgUsage = { usage: UsageView | null; overrideMinutes: number | null; atLimit: "limited" | "continue" };

// One organization's usage and the staff settings behind it, always filtered by that organization.
export async function loadOrgUsage(id: string): Promise<Loaded<OrgUsage>> {
  if (!serverDbReady()) return fail("The server database key is not set.");
  const db = adminDb();
  const [u, s] = await Promise.all([
    db.rpc("usage_check", { p_org: id }),
    db.from("usage_settings").select("minutes_override, at_limit").eq("organization_id", id).maybeSingle(),
  ]);
  const failed = u.error ?? s.error;
  if (failed) return fail(failed.message);
  const row = Array.isArray(u.data) ? (u.data[0] as UsageRow | undefined) : undefined;
  return {
    ok: true,
    data: {
      usage: usageView(row ?? null),
      overrideMinutes: (s.data?.minutes_override as number | null | undefined) ?? null,
      atLimit: s.data?.at_limit === "continue" ? "continue" : "limited",
    },
  };
}

export type PlanAllowance = { plan: string; included_minutes: number | null; updated_at: string };

export async function loadPlanAllowances(): Promise<Loaded<PlanAllowance[]>> {
  if (!serverDbReady()) return fail("The server database key is not set.");
  const { data, error } = await adminDb().from("usage_allowances").select("plan, included_minutes, updated_at").order("plan");
  if (error) return fail(error.message);
  return { ok: true, data: (data ?? []) as PlanAllowance[] };
}
