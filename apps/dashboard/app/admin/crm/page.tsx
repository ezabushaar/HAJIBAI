import type { Metadata } from "next";
import Link from "next/link";
import { DUE_PILL, DUE_TEXT, TaskLine } from "@/components/admin/crm-panel";
import { day, ResultNotice } from "@/components/admin/form-bits";
import { Notice } from "@/components/notice";
import { link, overline, pill, segment, segmentItem } from "@/components/ui";
import { SEGMENTS, segmentOf, type AdminOrgRow } from "@/lib/core/admin";
import { dueState, healthFlags, STAGES, type CrmAccount, type Stage } from "@/lib/core/admin-tools";
import { loadOrgRows, requirePlatformAdmin } from "@/lib/server/admin";
import { loadCrmAccounts, loadOpenTasks } from "@/lib/server/admin-tools";
import { card } from "@/components/admin/kit";

export const metadata: Metadata = { title: "CRM" };
export const dynamic = "force-dynamic";

type Col = Stage | "none";
const COLUMNS: Array<[Col, string]> = [["none", "Not set"], ...STAGES];

export default async function AdminCrm({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const view = sp.view === "board" ? "board" : "today";
  const owner = typeof sp.owner === "string" ? sp.owner.trim().toLowerCase().slice(0, 254) : "";
  const now = Date.now();
  const [rowsRes, crmRes, tasksRes] = await Promise.all([loadOrgRows(30), loadCrmAccounts(), loadOpenTasks()]);
  const rows = rowsRes.ok ? rowsRes.data : [];
  const crm = crmRes.ok ? crmRes.data : new Map<string, CrmAccount>();
  const owners = [...new Set([...crm.values()].map((c) => c.owner_email).filter((x): x is string => !!x))].sort();
  const mine = (orgId: string) => !owner || crm.get(orgId)?.owner_email === owner;

  // Follow-ups: every card whose date has come, plus the next seven days.
  const follow = rows
    .filter((r) => mine(r.organization_id))
    .map((r) => ({ row: r, c: crm.get(r.organization_id) }))
    .filter((x): x is { row: AdminOrgRow; c: CrmAccount } => !!x.c?.next_follow_up && dueState(x.c.next_follow_up, now) !== "later")
    .sort((a, b) => a.c.next_follow_up!.localeCompare(b.c.next_follow_up!));
  const tasks = (tasksRes.ok ? tasksRes.data : []).filter((t) => mine(t.organization_id));
  const dueTasks = tasks.filter((t) => ["overdue", "today", "soon"].includes(dueState(t.due_on, now)));
  const laterTasks = tasks.filter((t) => !dueTasks.includes(t));

  const byCol = new Map<Col, AdminOrgRow[]>(COLUMNS.map(([k]) => [k, []]));
  for (const r of rows) if (mine(r.organization_id)) byCol.get(crm.get(r.organization_id)?.stage ?? "none")!.push(r);

  const href = (v: string, o = owner) => {
    const u = new URLSearchParams({ view: v });
    if (o) u.set("owner", o);
    return `/admin/crm?${u}`;
  };

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">CRM</h1>
          <p className="mt-1 text-sm text-neutral-600">Sales stage, follow-ups and tasks for every customer. Edit a card on the customer&apos;s page.</p>
        </div>
        <nav className={segment} aria-label="View">
          <Link className={segmentItem(view === "today")} href={href("today")}>Follow up</Link>
          <Link className={segmentItem(view === "board")} href={href("board")}>Board</Link>
        </nav>
      </div>

      {owners.length ? (
        <nav aria-label="Sales owner" className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-neutral-600">Owner:</span>
          <Link className={owner ? pill.idle : pill.live} href={href(view, "")}>Everyone</Link>
          {owners.map((o) => <Link key={o} className={owner === o ? pill.live : pill.idle} href={href(view, o)}>{o}</Link>)}
        </nav>
      ) : null}

      <ResultNotice sp={sp} />
      {!rowsRes.ok ? <Notice tone="bad">Organizations could not be loaded: {rowsRes.reason}</Notice> : null}
      {!crmRes.ok ? <Notice tone="bad">The CRM could not be loaded: {crmRes.reason}</Notice> : null}
      {!tasksRes.ok ? <Notice tone="bad">Tasks could not be loaded: {tasksRes.reason}</Notice> : null}

      {view === "today" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className={`${card} p-4`}>
            <h2 className={overline}>Follow-ups due ({follow.length})</h2>
            {follow.length ? (
              <ul className="mt-2 divide-y divide-neutral-100">
                {follow.map(({ row, c }) => {
                  const due = dueState(c.next_follow_up, now);
                  return (
                    <li key={row.organization_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                      <div>
                        <Link className={`${link} font-medium`} href={`/admin/orgs/${row.organization_id}#crm`}>{row.name}</Link>
                        <div className="text-xs text-neutral-600">
                          {STAGES.find(([k]) => k === c.stage)?.[1]}{c.owner_email ? `, ${c.owner_email}` : ""}{c.contact_name ? `, ${c.contact_name}` : ""}
                        </div>
                      </div>
                      <span className={DUE_PILL[due]}>{DUE_TEXT[due]}, {day(c.next_follow_up)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-2 text-sm text-neutral-600">No follow-up due in the next 7 days.</p>}
          </section>
          <section className={`${card} p-4`}>
            <h2 className={overline}>Tasks due this week ({dueTasks.length})</h2>
            {dueTasks.length ? (
              <ul className="mt-2 space-y-3">
                {dueTasks.map((t) => <TaskLine key={t.id} task={t} org={t.organization_id} orgName={t.org_name} now={now} from="crm" />)}
              </ul>
            ) : <p className="mt-2 text-sm text-neutral-600">No task due this week.</p>}
            {laterTasks.length ? (
              <>
                <h3 className={`${overline} mt-5`}>Later or no date ({laterTasks.length})</h3>
                <ul className="mt-2 space-y-3">
                  {laterTasks.map((t) => <TaskLine key={t.id} task={t} org={t.organization_id} orgName={t.org_name} now={now} from="crm" />)}
                </ul>
              </>
            ) : null}
          </section>
        </div>
      ) : (
        <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-3 xl:grid-cols-6">
          {COLUMNS.map(([key, name]) => {
            const list = byCol.get(key)!;
            return (
              <section key={key} className="min-w-[14rem] rounded-xl bg-neutral-100 p-2">
                <h2 className="flex items-center justify-between px-1 py-1 text-sm font-medium">
                  <span>{name}</span>
                  <span className="text-xs text-neutral-600">{list.length}</span>
                </h2>
                <ul className="mt-1 space-y-2">
                  {list.map((r) => {
                    const c = crm.get(r.organization_id);
                    const seg = segmentOf(r, now);
                    const flags = healthFlags(r, now);
                    const due = dueState(c?.next_follow_up, now);
                    return (
                      <li key={r.organization_id} className={`${card} p-3 text-sm`}>
                        <Link className="font-medium hover:underline" href={`/admin/orgs/${r.organization_id}#crm`}>{r.name}</Link>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <span className={pill.idle}>{SEGMENTS.find(([s]) => s === seg)?.[1]}</span>
                          {flags.slice(0, 2).map((f) => <span key={f.key} title={f.detail} className={f.tone === "danger" ? pill.danger : pill.warning}>{f.label}</span>)}
                        </div>
                        {c?.owner_email ? <div className="mt-1 truncate text-xs text-neutral-600">{c.owner_email}</div> : null}
                        {c?.next_follow_up ? <div className="mt-1"><span className={DUE_PILL[due]}>Follow up {day(c.next_follow_up)}</span></div> : null}
                        {c?.tags.length ? <div className="mt-1 text-xs text-neutral-600">{c.tags.join(", ")}</div> : null}
                      </li>
                    );
                  })}
                  {!list.length ? <li className="px-1 py-2 text-xs text-neutral-600">None</li> : null}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
