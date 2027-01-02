import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/notice";
import { btn, btnQuiet, input, label, link, mono, panel, pill } from "@/components/ui";
import { filterOrgs, num, parseOrgFilter, SEGMENTS, segmentOf, type Segment } from "@/lib/core/admin";
import { trialStatus } from "@/lib/core/billing";
import { formatPhone } from "@/lib/core/phone";
import { healthFlags, STAGES, stageLabel } from "@/lib/core/admin-tools";
import { loadOrgRows, requirePlatformAdmin } from "@/lib/server/admin";
import { loadUsageRows } from "@/lib/server/admin-usage";
import type { UsageView } from "@/lib/core/usage";
import { loadCrmAccounts } from "@/lib/server/admin-tools";

// Used and included minutes this period, colored at 80% and 100%.
function UsageCell({ usage }: { usage: UsageView | undefined }) {
  if (!usage) return <>n/a</>;
  if (usage.allowanceMinutes == null) return <>{usage.usedMinutes}, no cap</>;
  const tone = usage.state === "over" ? pill.danger : usage.state === "warning" ? pill.warning : null;
  const text = `${usage.usedMinutes} of ${usage.allowanceMinutes}`;
  return tone ? <span className={tone}>{text} ({usage.percent}%)</span> : <>{text}</>;
}

export const metadata: Metadata = { title: "Organizations" };
export const dynamic = "force-dynamic";

const SEGMENT_PILL: Record<Segment, string> = { trial: pill.live, paying: pill.success, pilot: pill.idle, ended: pill.warning };
const PAGE = 100;

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC" }) : "never");

export default async function AdminOrgs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const params = await searchParams;
  const f = parseOrgFilter(params);
  const page = Math.max(1, Math.min(1000, Math.floor(Number(params.page) || 1)));
  const now = Date.now();
  const [res, usageRes, crmRes] = await Promise.all([loadOrgRows(30), loadUsageRows(), loadCrmAccounts()]);
  const usage = usageRes.ok ? usageRes.data : new Map<string, UsageView>();
  const crm = crmRes.ok ? crmRes.data : new Map();
  const all = res.ok ? res.data : [];
  const stageParam = typeof params.stage === "string" ? params.stage : "all";
  const stage = stageParam === "none" || STAGES.some(([k]) => k === stageParam) ? stageParam : "all";
  const attention = params.attention === "1";
  const matched = filterOrgs(all, f, now).filter((r) => {
    const c = crm.get(r.organization_id);
    if (stage === "none" && c) return false;
    if (stage !== "all" && stage !== "none" && c?.stage !== stage) return false;
    return !attention || healthFlags(r, now).length > 0;
  });
  const shown = matched.slice((page - 1) * PAGE, page * PAGE);
  const pages = Math.max(1, Math.ceil(matched.length / PAGE));
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (f.q) u.set("q", f.q);
    if (f.segment !== "all") u.set("segment", f.segment);
    if (f.state !== "all") u.set("state", f.state);
    if (f.live !== "all") u.set("live", f.live);
    if (stage !== "all") u.set("stage", stage);
    if (attention) u.set("attention", "1");
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return s ? `?${s}` : "";
  };

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.875rem] font-medium leading-tight tracking-[-0.035em] sm:text-[2.25rem]">Organizations</h1>
          <p className="mt-1 text-sm text-neutral-600">Search by name, slug, id or phone number. Call numbers cover the last 30 days.</p>
        </div>
        <a href="/admin/export/orgs" className={btnQuiet} download>Export CSV</a>
      </div>

      <form method="get" className={`${panel} grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_9rem_9rem_9rem_9rem_auto]`} role="search">
        <div>
          <label htmlFor="q" className={label}>Search</label>
          <input id="q" name="q" defaultValue={f.q} maxLength={100} className={`${input} mt-1`} placeholder="Name, slug, id or number" />
        </div>
        <div>
          <label htmlFor="segment" className={label}>Billing</label>
          <select id="segment" name="segment" defaultValue={f.segment} className={`${input} mt-1`}>
            <option value="all">All</option>
            {SEGMENTS.map(([s, name]) => <option key={s} value={s}>{name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="state" className={label}>Account</label>
          <select id="state" name="state" defaultValue={f.state} className={`${input} mt-1`}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
        <div>
          <label htmlFor="live" className={label}>Receptionist</label>
          <select id="live" name="live" defaultValue={f.live} className={`${input} mt-1`}>
            <option value="all">All</option>
            <option value="live">Live</option>
            <option value="draft">Draft</option>
          </select>
        </div>
        <div>
          <label htmlFor="stage" className={label}>Sales stage</label>
          <select id="stage" name="stage" defaultValue={stage} className={`${input} mt-1`}>
            <option value="all">All</option>
            <option value="none">Not set</option>
            {STAGES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex h-10 items-center gap-2 text-sm">
            <input type="checkbox" name="attention" value="1" defaultChecked={attention} className="size-4" />
            Needs attention
          </label>
          <button className={btn}>Filter</button>
          <Link href="/admin/orgs" className={btnQuiet}>Clear</Link>
        </div>
      </form>

      {!res.ok ? <Notice tone="bad">Organizations could not be loaded: {res.reason}</Notice> : null}
      {res.ok && !usageRes.ok ? <Notice tone="warn">Minutes this period could not be loaded: {usageRes.reason}</Notice> : null}
      {!crmRes.ok ? <Notice tone="warn">CRM data could not be loaded: {crmRes.reason}</Notice> : null}
      {res.ok ? (
        <p className="text-sm text-neutral-600" aria-live="polite">
          {matched.length} of {all.length} organization{all.length === 1 ? "" : "s"}
          {pages > 1 ? `, page ${page} of ${pages}` : ""}
        </p>
      ) : null}

      {shown.length ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-cloud text-xs text-slate">
              <tr>
                {["Organization", "Billing", "Stage", "Health", "Trial", "Number", "Receptionist", "Calls (30 days)", "Minutes (30 days)", "Minutes this period", "Last call", "Created"].map((h) => (
                  <th key={h} scope="col" className="p-3 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {shown.map((r) => {
                const seg = segmentOf(r, now);
                const trial =
                  r.plan === "trial" && seg !== "paying"
                    ? trialStatus({ plan: "trial", status: r.billing_status ?? "none", trial_ends_at: r.trial_ends_at, trial_call_limit: r.trial_call_limit }, num(r.calls_total), now)
                    : null;
                return (
                  <tr key={r.organization_id} className="align-top">
                    <td className="p-3">
                      <Link className={`${link} font-medium`} href={`/admin/orgs/${r.organization_id}`}>{r.name}</Link>
                      <div className="text-xs text-neutral-600">{r.slug}</div>
                      {r.org_status !== "active" ? <span className={`${pill.danger} mt-1`}>Suspended</span> : null}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className={SEGMENT_PILL[seg]}>{SEGMENTS.find(([s]) => s === seg)?.[1]}</span>
                      <div className="mt-1 text-xs text-neutral-600">{r.plan ?? "no billing row"}, {r.billing_status ?? "none"}</div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {stageLabel(crm.get(r.organization_id)?.stage)}
                      {crm.get(r.organization_id)?.owner_email ? <div className="text-xs text-neutral-600">{crm.get(r.organization_id)?.owner_email}</div> : null}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1">
                        {healthFlags(r, now).map((h) => (
                          <span key={h.key} title={h.detail} className={h.tone === "danger" ? pill.danger : pill.warning}>{h.label}</span>
                        ))}
                        {!healthFlags(r, now).length ? <span className="text-xs text-neutral-600">OK</span> : null}
                      </div>
                    </td>
                    <td className={`${mono} p-3 whitespace-nowrap text-xs`}>
                      {trial ? `${trial.daysLeft} days, ${trial.callsLeft} of ${trial.callLimit} calls left` : "n/a"}
                    </td>
                    <td className={`${mono} p-3 whitespace-nowrap`}>{r.e164 ? formatPhone(r.e164) : "none"}</td>
                    <td className="p-3">{r.published ? "Live" : "Draft"}</td>
                    <td className={`${mono} p-3`}>{num(r.calls_period)}</td>
                    <td className={`${mono} p-3`}>{Math.ceil(num(r.seconds_period) / 60)}</td>
                    <td className={`${mono} p-3 whitespace-nowrap`}><UsageCell usage={usage.get(r.organization_id)} /></td>
                    <td className="p-3 whitespace-nowrap">{date(r.last_call_at)}</td>
                    <td className="p-3 whitespace-nowrap">{date(r.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : res.ok ? (
        <p className="text-neutral-600">{all.length ? "No organization matches these filters." : "No organizations yet."}</p>
      ) : null}

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex gap-3 text-sm">
          {page > 1 ? <Link className={link} href={`/admin/orgs${qs(page - 1)}`}>Previous</Link> : null}
          {page < pages ? <Link className={link} href={`/admin/orgs${qs(page + 1)}`}>Next</Link> : null}
        </nav>
      ) : null}
    </main>
  );
}
