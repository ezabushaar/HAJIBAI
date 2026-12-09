import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/page";
import { btnSmall, panel } from "@/components/ui";
import { activityLabel } from "@/lib/core/activity";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Activity" };

const PAGE = 50;

type Row = { id: number; created_at: string; action: string; who: string; actor_user_id: string | null; detail: Record<string, unknown> | null };

// Who changed what in this account. Owners and admins only.
export default async function Activity({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const sp = await searchParams;
  const before = sp.before && /^\d{1,18}$/.test(sp.before) ? Number(sp.before) : null;
  const { supabase, user, org } = await requireOrg();
  if (!canManage(org.role)) {
    return (
      <div>
        <PageHeader title="Activity" />
        <EmptyState title="Owners and admins only">Ask the owner of this account if you need to see who changed what.</EmptyState>
      </div>
    );
  }
  const { data, error } = await supabase.rpc("org_activity", { p_org: org.id, p_before: before, p_limit: PAGE });
  const rows = (data ?? []) as Row[];
  const last = rows.at(-1);

  return (
    <div>
      <PageHeader title="Activity">Who changed what in this account, newest first. Calls and messages are not listed here.</PageHeader>
      {error ? (
        <EmptyState title="Activity could not be loaded">Try again in a moment.</EmptyState>
      ) : !rows.length ? (
        <EmptyState title={before ? "No older activity" : "No activity yet"} action={before ? { href: "/dashboard/account/activity", label: "Back to newest" } : undefined}>
          Changes to settings, hours, answers and contacts appear here.
        </EmptyState>
      ) : (
        <>
          <ul className={`${panel} divide-y divide-neutral-100 text-sm`}>
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 p-4">
                <span>
                  <span className="font-medium">{activityLabel(r.action, r.detail)}</span>
                  <span className="ms-2 text-neutral-600">{r.who === "staff" ? "by Hajib staff" : r.actor_user_id === user.id ? "by you" : r.actor_user_id ? "by a teammate" : ""}</span>
                </span>
                <time dateTime={r.created_at} className="text-xs text-slate">
                  {new Date(r.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ul>
          {rows.length === PAGE && last ? (
            <div className="mt-4"><Link href={`/dashboard/account/activity?before=${last.id}`} className={btnSmall}>Older</Link></div>
          ) : null}
        </>
      )}
    </div>
  );
}
