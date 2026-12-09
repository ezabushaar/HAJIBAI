import type { Metadata } from "next";
import Link from "next/link";
import { bulkCrm } from "@/app/actions/admin-tools";
import { ResultNotice } from "@/components/admin/form-bits";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, input, label, link, mono, panel, pill } from "@/components/ui";
import { filterOrgs, num, parseOrgFilter, SEGMENTS, segmentOf, type Segment } from "@/lib/core/admin";
import { trialStatus } from "@/lib/core/billing";
import { formatPhone } from "@/lib/core/phone";
import { adminCan, healthFlags, STAGES, stageLabel } from "@/lib/core/admin-tools";
import { loadOrgRows, requireAdmin } from "@/lib/server/admin";
import { loadCrmAccounts } from "@/lib/server/admin-tools";

export const metadata: Metadata = { title: "Organizations" };
export const dynamic = "force-dynamic";

const SEGMENT_PILL: Record<Segment, string> = { trial: pill.live, paying: pill.success, pilot: pill.idle, ended: pill.warning };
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
  const [res, crmRes] = await Promise.all([loadOrgRows(30), loadCrmAccounts()]);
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

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Organizations</h1>
          <p className="mt-1 text-sm text-neutral-600">Search by name, slug, id or phone number. Call numbers cover the last 30 days.</p>
        </div>
        <span className="flex gap-2">
          <a href="/admin/export/orgs" className={btnQuiet} download>Export CSV</a>
          <a href="/admin/export/usage" className={btnQuiet} download>Usage CSV</a>
        </span>
      </div>

      <ResultNotice sp={params} />

      <nav aria-label="Views" className="flex flex-wrap gap-2">
        {VIEWS.map(([name, href]) => {
          const on = `/admin/orgs${qs(1)}` === href;
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} className={on ? `${btn} h-8 px-3 text-[13px]` : `${btnQuiet} h-8 px-3 text-[13px]`}>
              {name}
            </Link>
          );
        })}
      </nav>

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
        {ownerParam ? <input type="hidden" name="owner" value={ownerParam} /> : null}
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
      {!crmRes.ok ? <Notice tone="warn">CRM data could not be loaded: {crmRes.reason}</Notice> : null}
      {res.ok ? (
        <p className="text-sm text-neutral-600" aria-live="polite">
          {matched.length} of {all.length} organization{all.length === 1 ? "" : "s"}
          {pages > 1 ? `, page ${page} of ${pages}` : ""}
        </p>
      ) : null}

      {shown.length && canBulk ? (
        // The row checkboxes below belong to this form through form="bulk".
        <form id="bulk" action={bulkCrm} className={`${panel} flex flex-wrap items-end gap-3 p-4`}>
          <input type="hidden" name="back" value={`/admin/orgs${qs(page)}`} />
          <p className="w-full text-sm text-neutral-600">Change the ticked organizations. Leave a field empty to keep it as it is.</p>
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
          <label className="flex h-10 items-center gap-2 text-sm">
            <input type="checkbox" name="clear_owner" value="yes" className="size-4" />
            Remove the sales owner
          </label>
          <SubmitButton className={btn} pendingText="Saving...">Apply to ticked</SubmitButton>
        </form>
      ) : null}

      {shown.length ? (
        <div className={`${panel} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-cloud text-xs text-slate">
              <tr>
                {canBulk ? <th scope="col" className="p-3"><span className="sr-only">Pick</span></th> : null}
                {["Organization", "Billing", "Stage", "Health", "Trial", "Number", "Receptionist", "Calls (30 days)", "Minutes (30 days)", "Last call", "Created"].map((h) => (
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
                    {canBulk ? (
                      <td className="p-3">
                        <input type="checkbox" form="bulk" name="org" value={r.organization_id} aria-label={`Pick ${r.name}`} className="size-4" />
                      </td>
                    ) : null}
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
