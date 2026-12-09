import type { Metadata } from "next";
import Link from "next/link";
import { when } from "@/components/admin/form-bits";
import { Notice } from "@/components/notice";
import { link, segment, segmentItem } from "@/components/ui";
import { UUID_RE } from "@/lib/core/admin";
import { actionLabel, parseActivityFilter } from "@/lib/core/admin-tools";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { ACTIVITY_PAGE, loadActivity } from "@/lib/server/admin-tools";
import { card } from "@/components/admin/kit";

export const metadata: Metadata = { title: "Activity" };
export const dynamic = "force-dynamic";

const fmt = (v: unknown): string =>
  v == null ? "none" : Array.isArray(v) ? (v.length ? v.join(", ") : "none") : typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? when(v) : String(v);

// The before/after of a change, the reason, and any other detail, in one line each.
function Detail({ detail }: { detail: Record<string, unknown> }) {
  const before = detail.before as Record<string, unknown> | undefined;
  const after = detail.after as Record<string, unknown> | undefined;
  const changed = before && after ? Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])) : [];
  const rest = Object.entries(detail).filter(([k]) => !["before", "after", "note", "by", "user_id", "note_id"].includes(k));
  return (
    <div className="text-xs text-neutral-600">
      {changed.map((k) => <div key={k}>{k.replaceAll("_", " ")}: {fmt(before?.[k])} to {fmt(after?.[k])}</div>)}
      {rest.length ? <div>{rest.map(([k, v]) => `${k.replaceAll("_", " ")}: ${fmt(v)}`).join(", ")}</div> : null}
      {typeof detail.note === "string" ? <div>Reason: {detail.note}</div> : null}
    </div>
  );
}

export default async function AdminActivity({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const f = parseActivityFilter(await searchParams, UUID_RE);
  const res = await loadActivity(f);
  const pages = res.ok ? Math.max(1, Math.ceil(res.data.total / ACTIVITY_PAGE)) : 1;
  const href = (who: string, page = 1, org: string | null = f.org) => {
    const u = new URLSearchParams();
    if (who !== "all") u.set("who", who);
    if (org) u.set("org", org);
    if (page > 1) u.set("page", String(page));
    const s = u.toString();
    return s ? `/admin/activity?${s}` : "/admin/activity";
  };

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Activity</h1>
          <p className="mt-1 text-sm text-neutral-600">Everything recorded in the audit trail, newest first. Times are UTC.</p>
        </div>
        <nav className={segment} aria-label="Who">
          <Link className={segmentItem(f.who === "all")} href={href("all")}>Everything</Link>
          <Link className={segmentItem(f.who === "staff")} href={href("staff")}>Staff</Link>
          <Link className={segmentItem(f.who === "customers")} href={href("customers")}>Customers and system</Link>
        </nav>
      </div>
      {f.org ? <p className="text-sm">One organization only. <Link className={link} href={href(f.who, 1, null)}>Show all</Link></p> : null}
      {!res.ok ? <Notice tone="bad">Activity could not be loaded: {res.reason}</Notice> : res.data.rows.length ? (
        <ul className={`${card} divide-y divide-neutral-100 text-sm`}>
          {res.data.rows.map((a) => (
            <li key={a.id} className="grid gap-1 p-3 sm:grid-cols-[12rem_1fr]">
              <span className="text-neutral-600">{when(a.created_at)}</span>
              <div>
                <div>
                  <span className="font-medium">{actionLabel(a.action)}</span>
                  {a.organization_id ? (
                    <> for <Link className={link} href={`/admin/orgs/${a.organization_id}`}>{a.org_name ?? "deleted organization"}</Link></>
                  ) : <span className="text-neutral-600"> (platform)</span>}
                  <span className="text-neutral-600"> by {a.actor_user_id ? (a.actor_email ?? a.actor_user_id) : "System"}</span>
                </div>
                <Detail detail={a.detail ?? {}} />
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="text-neutral-600">Nothing recorded yet.</p>}
      {res.ok && pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
          {f.page > 1 ? <Link className={link} href={href(f.who, f.page - 1)}>Newer</Link> : null}
          <span className="text-neutral-600">Page {f.page} of {pages}</span>
          {f.page < pages ? <Link className={link} href={href(f.who, f.page + 1)}>Older</Link> : null}
        </nav>
      ) : null}
    </main>
  );
}
