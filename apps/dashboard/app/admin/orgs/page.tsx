import type { Metadata } from "next";
import Link from "next/link";
import { bulkCrm } from "@/app/actions/admin-tools";
import { ResultNotice } from "@/components/admin/form-bits";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { AdminIcon } from "@/components/admin/icons";
import { Badge, card, Empty, Monogram, PageHeader, tableWrap, tbody, td, th, thead, trHover, type Tone } from "@/components/admin/kit";
import { btn, input, label, pill } from "@/components/ui";
import { filterOrgs, num, parseOrgFilter, SEGMENTS, segmentOf, type Segment } from "@/lib/core/admin";
import { trialStatus } from "@/lib/core/billing";
import { formatPhone } from "@/lib/core/phone";
import { adminCan, healthFlags, STAGES, stageLabel } from "@/lib/core/admin-tools";
import { loadOrgRows, requireAdmin } from "@/lib/server/admin";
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

const SEGMENT_TONE: Record<Segment, Tone> = { trial: "teal", paying: "success", pilot: "info", ended: "warning" };
const PAGE = 100;

// Ready-made views. Every filter lives in the address, so any other view can be bookmarked too.
const VIEWS: Array<[string, string]> = [
  ["All", "/admin/orgs"],
  ["Mine", "/admin/orgs?owner=me"],
  ["Needs attention", "/admin/orgs?attention=1"],
  ["Trials", "/admin/orgs?segment=trial"],
  ["Paying", "/admin/orgs?segment=paying"],
  ["Not live yet", "/admin/orgs?live=draft&state=active"],
  ["At risk", "/admin/orgs?stage=at_risk"],
  ["No sales stage", "/admin/orgs?stage=none"],
];

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC" }) : "never");

export default async function AdminOrgs({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { user, role } = await requireAdmin();
  const canBulk = adminCan(role, "crm");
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
  const ownerParam = typeof params.owner === "string" ? params.owner.trim().toLowerCase().slice(0, 254) : "";
  const owner = ownerParam === "me" ? (user.email ?? "").toLowerCase() : ownerParam;
  const matched = filterOrgs(all, f, now).filter((r) => {
    const c = crm.get(r.organization_id);
    if (owner && c?.owner_email !== owner) return false;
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
    if (ownerParam) u.set("owner", ownerParam);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return s ? `?${s}` : "";
  };

  const sel = "h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] hover:border-neutral-300 focus:border-carbon focus:outline-2 focus:outline-offset-1 focus:outline-teal-600";
  const small = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-[13px] font-medium text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] transition-colors hover:bg-neutral-50";
  const dark = "inline-flex h-9 items-center gap-1.5 rounded-lg bg-carbon px-3.5 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(11,16,21,0.12)] transition-colors hover:bg-graphite";

  return (
    <main className="space-y-6">
      <PageHeader
        title="Organizations"
        description="Every business on Hajib. Search by name, slug, id or phone number. Calls and minutes cover the last 30 days."
        actions={
          <>
            <a href="/admin/export/orgs" className={small} download>Export CSV</a>
            <a href="/admin/export/usage" className={small} download>Usage CSV</a>
          </>
        }
      />

      <ResultNotice sp={params} />

      <nav aria-label="Views" className="-mb-px flex gap-1 overflow-x-auto border-b border-neutral-200">
        {VIEWS.map(([name, href]) => {
          const on = `/admin/orgs${qs(1)}` === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={`relative whitespace-nowrap px-3 pb-2.5 pt-1 text-[13px] font-medium transition-colors ${on ? "text-carbon" : "text-neutral-500 hover:text-carbon"}`}
            >
              {name}
              {on ? <span aria-hidden className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-carbon" /> : null}
            </Link>
          );
        })}
      </nav>

      <form method="get" role="search" className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[16rem] flex-1">
          <AdminIcon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={f.q} maxLength={100} className={`${sel} w-full ps-9`} placeholder="Name, slug, id or number" />
        </div>
        <label htmlFor="segment" className="sr-only">Billing</label>
        <select id="segment" name="segment" defaultValue={f.segment} className={sel}>
          <option value="all">Any billing</option>
          {SEGMENTS.map(([s, name]) => <option key={s} value={s}>{name}</option>)}
        </select>
        <label htmlFor="state" className="sr-only">Account</label>
        <select id="state" name="state" defaultValue={f.state} className={sel}>
          <option value="all">Any account state</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <label htmlFor="live" className="sr-only">Receptionist</label>
        <select id="live" name="live" defaultValue={f.live} className={sel}>
          <option value="all">Live or draft</option>
          <option value="live">Live</option>
          <option value="draft">Draft</option>
        </select>
        <label htmlFor="stage" className="sr-only">Sales stage</label>
        <select id="stage" name="stage" defaultValue={stage} className={sel}>
          <option value="all">Any sales stage</option>
          <option value="none">No stage</option>
          {STAGES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
        {ownerParam ? <input type="hidden" name="owner" value={ownerParam} /> : null}
        <label className={`${small} cursor-pointer`}>
          <input type="checkbox" name="attention" value="1" defaultChecked={attention} className="size-3.5 accent-carbon" />
          Needs attention
        </label>
        <button className={dark}>Apply</button>
        <Link href="/admin/orgs" className="px-2 text-[13px] font-medium text-neutral-500 hover:text-carbon">Clear</Link>
      </form>

      {!res.ok ? <Notice tone="bad">Organizations could not be loaded: {res.reason}</Notice> : null}
      {res.ok && !usageRes.ok ? <Notice tone="warn">Minutes this period could not be loaded: {usageRes.reason}</Notice> : null}
      {!crmRes.ok ? <Notice tone="warn">CRM data could not be loaded: {crmRes.reason}</Notice> : null}

      <div className={tableWrap}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3">
          <p className="text-[13px] text-neutral-500" aria-live="polite">
            {res.ok ? (
              <>
                <span className={`tabular-nums font-medium text-carbon`}>{matched.length}</span> of {all.length} organization{all.length === 1 ? "" : "s"}
                {pages > 1 ? `, page ${page} of ${pages}` : ""}
              </>
            ) : "Not available"}
          </p>
          {shown.length && canBulk ? (
            <details className="group relative">
              <summary className={`${small} cursor-pointer list-none`}>Bulk edit ticked</summary>
              {/* The row checkboxes below belong to this form through form="bulk". */}
              <form id="bulk" action={bulkCrm} className={`${card} absolute end-0 z-10 mt-2 w-80 space-y-3 p-4`}>
                <input type="hidden" name="back" value={`/admin/orgs${qs(page)}`} />
                <p className="text-[12px] text-neutral-500">Change the ticked organizations. Leave a field empty to keep it.</p>
                <div>
                  <label htmlFor="bulk-stage" className={label}>Sales stage</label>
                  <select id="bulk-stage" name="stage" defaultValue="" className={`${input} mt-1`}>
                    <option value="">Keep</option>
                    {STAGES.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="bulk-owner" className={label}>Sales owner email</label>
                  <input id="bulk-owner" name="owner" type="email" maxLength={254} className={`${input} mt-1`} placeholder="Keep" />
                </div>
                <label className="flex items-center gap-2 text-[13px]">
                  <input type="checkbox" name="clear_owner" value="yes" className="size-4" />
                  Remove the sales owner
                </label>
                <SubmitButton className={`${btn} w-full`} pendingText="Saving...">Apply to ticked</SubmitButton>
              </form>
            </details>
          ) : null}
        </div>

        {shown.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className={thead}>
                <tr>
                  {canBulk ? <th scope="col" className={`${th} w-10`}><span className="sr-only">Pick</span></th> : null}
                  <th scope="col" className={th}>Organization</th>
                  <th scope="col" className={th}>Billing</th>
                  <th scope="col" className={th}>Health</th>
                  <th scope="col" className={th}>Sales</th>
                  <th scope="col" className={th}>Trial</th>
                  <th scope="col" className={th}>Line</th>
                  <th scope="col" className={`${th} text-right`}>Calls</th>
                  <th scope="col" className={`${th} text-right`}>Minutes</th>
                  <th scope="col" className={th}>This period</th>
                  <th scope="col" className={th}>Last call</th>
                  <th scope="col" className={th}>Joined</th>
                </tr>
              </thead>
              <tbody className={tbody}>
                {shown.map((r) => {
                  const seg = segmentOf(r, now);
                  const flags = healthFlags(r, now);
                  const c = crm.get(r.organization_id);
                  const trial =
                    r.plan === "trial" && seg !== "paying"
                      ? trialStatus({ plan: "trial", status: r.billing_status ?? "none", trial_ends_at: r.trial_ends_at, trial_call_limit: r.trial_call_limit }, num(r.calls_total), now)
                      : null;
                  return (
                    <tr key={r.organization_id} className={trHover}>
                      {canBulk ? (
                        <td className={td}>
                          <input type="checkbox" form="bulk" name="org" value={r.organization_id} aria-label={`Pick ${r.name}`} className="size-4 accent-carbon" />
                        </td>
                      ) : null}
                      <td className={td}>
                        <Link href={`/admin/orgs/${r.organization_id}`} className="group flex items-center gap-3">
                          <Monogram name={r.name} />
                          <span className="min-w-0">
                            <span className="block max-w-[16rem] truncate font-medium text-carbon group-hover:underline">{r.name}</span>
                            <span className="block text-[12px] text-neutral-500">{r.slug}</span>
                          </span>
                          {r.org_status !== "active" ? <Badge tone="danger">Suspended</Badge> : null}
                        </Link>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <Badge tone={SEGMENT_TONE[seg]}>{SEGMENTS.find(([s]) => s === seg)?.[1]}</Badge>
                        <div className="mt-1 text-[11px] text-neutral-500">{r.plan ?? "no billing row"}, {r.billing_status ?? "none"}</div>
                      </td>
                      <td className={td}>
                        <div className="flex max-w-[14rem] flex-wrap gap-1">
                          {flags.map((h) => (
                            <span key={h.key} title={h.detail}><Badge tone={h.tone === "danger" ? "danger" : "warning"}>{h.label}</Badge></span>
                          ))}
                          {!flags.length ? <Badge tone="success" dot>Healthy</Badge> : null}
                        </div>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-carbon">{stageLabel(c?.stage)}</div>
                        {c?.owner_email ? <div className="max-w-[12rem] truncate text-[11px] text-neutral-500">{c.owner_email}</div> : null}
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        {trial ? (
                          <div className="w-28">
                            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
                              <div className="h-full rounded-full bg-teal-400" style={{ width: `${trial.callLimit ? Math.min(100, ((trial.callLimit - trial.callsLeft) / trial.callLimit) * 100) : 0}%` }} />
                            </div>
                            <div className={`tabular-nums mt-1 text-[11px] text-neutral-500`}>{trial.daysLeft} days, {trial.callsLeft} of {trial.callLimit} calls left</div>
                          </div>
                        ) : (
                          <span className="text-neutral-300">None</span>
                        )}
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="flex items-center gap-2">
                          <span aria-hidden className={`h-2 w-2 rounded-full ${r.published ? "bg-teal-500 shadow-[0_0_0_3px_rgba(0,184,156,0.15)]" : "bg-neutral-300"}`} />
                          <span className="tabular-nums">{r.e164 ? formatPhone(r.e164) : "No number"}</span>
                        </div>
                        <div className="ms-4 text-[11px] text-neutral-500">{r.published ? "Live" : "Draft"}</div>
                      </td>
                      <td className={`${td} tabular-nums text-right font-medium`}>{num(r.calls_period).toLocaleString("en-US")}</td>
                      <td className={`${td} tabular-nums text-right text-neutral-600`}>{Math.ceil(num(r.seconds_period) / 60).toLocaleString("en-US")}</td>
                      <td className={`${td} tabular-nums whitespace-nowrap text-[13px]`}><UsageCell usage={usage.get(r.organization_id)} /></td>
                      <td className={`${td} whitespace-nowrap text-neutral-600`}>{date(r.last_call_at)}</td>
                      <td className={`${td} whitespace-nowrap text-neutral-600`}>{date(r.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : res.ok ? (
          <Empty title={all.length ? "No organization matches these filters" : "No organizations yet"} icon="orgs">
            {all.length ? <Link href="/admin/orgs" className="font-medium text-teal-700">Clear the filters</Link> : "They show up here as soon as someone signs up."}
          </Empty>
        ) : null}

        {pages > 1 ? (
          <nav aria-label="Pages" className="flex items-center justify-between border-t border-neutral-100 px-4 py-3 text-[13px]">
            <span className="text-neutral-500">Page {page} of {pages}</span>
            <span className="flex gap-2">
              {page > 1 ? <Link className={small} href={`/admin/orgs${qs(page - 1)}`}>Previous</Link> : null}
              {page < pages ? <Link className={small} href={`/admin/orgs${qs(page + 1)}`}>Next</Link> : null}
            </span>
          </nav>
        ) : null}
      </div>
    </main>
  );
}
