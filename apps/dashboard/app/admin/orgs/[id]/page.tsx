import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminAction } from "@/app/actions/admin";
import { saveFeatures } from "@/app/actions/admin-tools";
import { CrmPanel } from "@/components/admin/crm-panel";
import { Confirm as ConfirmBox, ResultNotice } from "@/components/admin/form-bits";
import { BarChart } from "@/components/admin/bar-chart";
import { AdminIcon } from "@/components/admin/icons";
import { Badge, Card, card, Monogram, type Tone } from "@/components/admin/kit";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnDanger, input, label, link, mono, overline, pill } from "@/components/ui";
import { dailyTotals, HANG_UP_SECONDS, num, SEGMENTS, segmentOf, subscriptionInForce, UUID_RE, type AdminOrgRow } from "@/lib/core/admin";
import { clock } from "@/lib/core/analytics";
import { trialStatus } from "@/lib/core/billing";
import { formatPhone } from "@/lib/core/phone";
import { actionLabel, FEATURES, healthFlags } from "@/lib/core/admin-tools";
import { loadDaily, loadOrgDetail, requirePlatformAdmin } from "@/lib/server/admin";
import { OrgUsageSection } from "@/components/admin/org-usage";
import { loadOrgUsage } from "@/lib/server/admin-usage";
import { loadCrmAccount, loadCrmNotes, loadDisabledFeatures } from "@/lib/server/admin-tools";

export const metadata: Metadata = { title: "Organization" };
export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  trial_extended: "Trial extended. The change is in the audit trail below.",
  plan_pilot: "Moved to the pilot plan. The change is in the audit trail below.",
  plan_trial: "Moved to a free trial. The change is in the audit trail below.",
  suspended: "Organization suspended. Its calls now get the neutral fallback greeting.",
  reactivated: "Organization reactivated.",
};
const ERRORS: Record<string, string> = {
  role: "Your staff role does not allow this change. Ask an owner. Nothing was changed.",
  rate: "Too many changes in a short time. Wait a minute and try again. Nothing was changed.",
  confirm: "Tick the confirmation box first. Nothing was changed.",
  confirm_name: "Type the organization's name exactly to suspend it. Nothing was changed.",
  confirm_name_paying: "This is a paying customer: type the organization's name exactly. Nothing was changed.",
  note: "Give a reason of 3 to 500 characters. It is kept in the audit trail. Nothing was changed.",
  extend: "Give 1 to 90 days, 1 to 1000 more calls, or both. Nothing was changed.",
  trial_days: "A trial needs 1 to 90 days. Nothing was changed.",
  input: "That request was not valid. Nothing was changed.",
  state: "Not possible in the organization's current state (for example it pays through Stripe, or already has that setting). Nothing was changed.",
  not_found: "That organization no longer exists.",
  no_db: "The server database key is not set.",
  failed: "That did not save. Nothing was changed. Try again.",
};

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short" }) + " UTC" : "none";


function Change({ detail }: { detail: Record<string, unknown> }) {
  const before = detail.before as Record<string, unknown> | undefined;
  const after = detail.after as Record<string, unknown> | undefined;
  const note = typeof detail.note === "string" ? detail.note : null;
  const fmt = (v: unknown) => (v == null ? "none" : typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? when(v) : String(v));
  const keys = before && after ? Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])) : [];
  const rest = Object.entries(detail).filter(([k]) => !["before", "after", "note", "by"].includes(k));
  return (
    <div className="text-xs text-neutral-600">
      {keys.map((k) => (
        <div key={k}>{k.replaceAll("_", " ")}: {fmt(before?.[k])} to {fmt(after?.[k])}</div>
      ))}
      {!keys.length && rest.length ? <div>{rest.map(([k, v]) => `${k.replaceAll("_", " ")}: ${fmt(v)}`).join(", ")}</div> : null}
      {note ? <div>Reason: {note}</div> : null}
    </div>
  );
}

function Confirm({ text }: { text: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4" />
      <span>{text}</span>
    </label>
  );
}

function Reason({ id }: { id: string }) {
  return (
    <div>
      <label htmlFor={id} className={label}>Reason (kept in the audit trail)</label>
      <input id={id} name="note" required minLength={3} maxLength={500} className={`${input} mt-1`} />
    </div>
  );
}

export default async function AdminOrg({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePlatformAdmin();
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const sp = await searchParams;
  const done = typeof sp.done === "string" ? DONE[sp.done] : undefined;
  const error = typeof sp.error === "string" ? (ERRORS[sp.error] ?? ERRORS.failed) : undefined;
  const sec = sp.sec === "crm" || sp.sec === "features" ? sp.sec : null;

  const [res, dailyRes, usageRes, crmRes, notesRes, featRes] = await Promise.all([
    loadOrgDetail(id), loadDaily(30, id), loadOrgUsage(id), loadCrmAccount(id), loadCrmNotes(id), loadDisabledFeatures(id),
  ]);
  if (!res.ok) {
    return (
      <main className="space-y-4">
        <Link className={link} href="/admin/orgs">All organizations</Link>
        <Notice tone="bad">This organization could not be loaded: {res.reason}</Notice>
      </main>
    );
  }
  if (!res.data) notFound();
  const d = res.data;
  const now = Date.now();
  const b = d.billing;
  // The same rules as the list and the overview, applied to this one organization.
  const asRow: AdminOrgRow = {
    organization_id: d.org.id, name: d.org.name, slug: d.org.slug, org_status: d.org.status, business_type: d.org.business_type,
    created_at: d.org.created_at, plan: b?.plan ?? null, billing_status: b?.status ?? null, trial_ends_at: b?.trial_ends_at ?? null,
    trial_call_limit: b?.trial_call_limit ?? null, stripe_subscription_id: b?.stripe_subscription_id ?? null,
    cancel_at_period_end: b?.cancel_at_period_end ?? null, current_period_end: b?.current_period_end ?? null,
    calls_total: d.callsTotal, calls_period: null, seconds_period: null, last_call_at: d.recentCalls[0]?.started_at ?? null,
    e164: d.numbers[0]?.e164 ?? null, published: d.config?.published ?? false,
  };
  const seg = segmentOf(asRow, now);
  const inForce = subscriptionInForce(b?.status);
  const trial = b?.plan === "trial" && !inForce
    ? trialStatus({ plan: "trial", status: b.status, trial_ends_at: b.trial_ends_at, trial_call_limit: b.trial_call_limit }, d.callsTotal, now)
    : null;
  const days = dailyRes.ok ? dailyRes.data : [];
  const t = dailyTotals(days);
  const suspended = d.org.status !== "active";
  const flags = healthFlags(asRow, now);
  const off = new Set(featRes.ok ? featRes.data : []);
  const who = (uid: string | null) => (uid ? (d.actorEmails.get(uid) ?? uid) : "System");

  const tone = (seg === "paying" ? "success" : seg === "trial" ? "teal" : seg === "pilot" ? "info" : "warning") as Tone;
  const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
    <div className="flex items-start justify-between gap-4 py-2 text-[13px]">
      <dt className="shrink-0 text-neutral-500">{k}</dt>
      <dd className="min-w-0 text-right text-carbon">{children}</dd>
    </div>
  );
  const quiet = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-[13px] font-medium text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] transition-colors hover:bg-neutral-50";

  return (
    <main className="space-y-6">
      <Link href="/admin/orgs" className="inline-flex items-center gap-1 text-[13px] text-neutral-500 transition-colors hover:text-carbon">
        <AdminIcon name="back" className="h-3.5 w-3.5" />
        Organizations
      </Link>

      <div className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-start justify-between gap-5 bg-gradient-to-b from-neutral-25 to-white p-6">
          <div className="flex min-w-0 items-start gap-4">
            <Monogram name={d.org.name} className="h-14 w-14 rounded-2xl text-[18px]" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em]">{d.org.name}</h1>
                <Badge tone={tone}>{SEGMENTS.find(([s]) => s === seg)?.[1]}</Badge>
                {suspended ? <Badge tone="danger">Suspended</Badge> : null}
                <Badge tone={d.config?.published ? "teal" : "neutral"}>{d.config?.published ? "Live" : "Draft"}</Badge>
              </div>
              <p className="mt-1 text-[13px] text-neutral-500">
                {d.org.business_type} · joined {when(d.org.created_at)}
              </p>
              <p className="mt-1 font-mono text-[11px] text-neutral-400">{d.org.slug} · {d.org.id}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/orgs/${d.org.id}/settings`} className={quiet}>
              View settings
              <AdminIcon name="external" className="h-3.5 w-3.5" />
            </Link>
            <a href="#crm" className={quiet}>CRM</a>
            <a href="#actions" className="inline-flex h-9 items-center rounded-lg bg-carbon px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-graphite">Staff actions</a>
          </div>
        </div>
        {flags.length ? (
          <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-warning/20 bg-warning-subtle/50 px-6 py-3 text-[13px] text-warning-text">
            {flags.map((f) => (
              <span key={f.key} className="inline-flex items-center gap-2">
                <AdminIcon name="alert" className="h-3.5 w-3.5" />
                <span className="font-medium">{f.label}:</span> {f.detail}
              </span>
            ))}
          </div>
        ) : null}
        <dl className="grid grid-cols-2 divide-neutral-100 border-t border-neutral-100 sm:grid-cols-4 sm:divide-x">
          {[
            ["Calls since signup", d.callsTotal.toLocaleString("en-US")],
            ["Calls, 30 days", dailyRes.ok ? t.calls.toLocaleString("en-US") : "?"],
            ["Minutes, 30 days", dailyRes.ok ? t.minutes.toLocaleString("en-US") : "?"],
            ["Trial", trial ? `${trial.daysLeft} days, ${trial.callsLeft} calls left` : inForce ? "Paying" : "None"],
          ].map(([k, v]) => (
            <div key={k} className="px-6 py-4">
              <dt className="text-[12px] text-neutral-500">{k}</dt>
              <dd className="mt-1 text-[18px] font-semibold tabular-nums tracking-[-0.02em]">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {!sec && done ? <Notice tone="ok">{done}</Notice> : null}
      {!sec && error ? <Notice tone="bad">{error}</Notice> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Account">
          <dl className="-my-2 divide-y divide-neutral-100">
            <Row k="Type">{d.org.business_type}</Row>
            <Row k="Status">{suspended ? "Suspended" : "Active"}</Row>
            <Row k="Receptionist">{d.config ? `${d.config.published ? "Live" : "Draft"}, voice ${d.config.voice}` : "Not set up"}</Row>
            <Row k="Time zone">{d.config?.timezone ?? "Not set"}</Row>
            <Row k="Number">{d.numbers.length ? d.numbers.map((n) => `${formatPhone(n.e164)} (${n.source})`).join(", ") : "None"}</Row>
          </dl>
        </Card>
        <Card title="Billing">
          {b ? (
            <dl className="-my-2 divide-y divide-neutral-100">
              <Row k="Plan">{b.plan}</Row>
              <Row k="Subscription">{b.status}{b.cancel_at_period_end ? ", cancels at period end" : ""}</Row>
              {b.current_period_end ? <Row k="Period ends">{when(b.current_period_end)}</Row> : null}
              {trial ? <Row k="Trial ends">{when(b.trial_ends_at)}</Row> : null}
              {trial ? <Row k="Trial calls">{trial.callsUsed} of {trial.callLimit} used</Row> : null}
              <Row k="Stripe"><span className="font-mono text-[11px]">{b.stripe_customer_id ?? "no customer"}</span></Row>
              <Row k="Updated">{when(b.updated_at)}</Row>
            </dl>
          ) : <p className="text-[13px] text-danger-text">No billing row. This organization cannot take calls.</p>}
        </Card>
        <Card title="People" description={`${d.members.length} member${d.members.length === 1 ? "" : "s"}`}>
          <ul className="-my-1 space-y-2.5">
            {d.members.map((m) => (
              <li key={m.user_id} className="flex items-center gap-3">
                <Monogram name={m.email ?? m.user_id} className="h-8 w-8 rounded-full text-[11px]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] text-carbon">{m.email ?? <span className="font-mono text-[11px]">{m.user_id}</span>}</div>
                </div>
                <Badge tone={m.role === "owner" ? "teal" : "neutral"} dot={false}>{m.role}</Badge>
              </li>
            ))}
            {!d.members.length ? <li className="text-[13px] text-neutral-500">No members.</li> : null}
          </ul>
        </Card>
      </div>

      <section id="crm" className="scroll-mt-6">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Sales and customer success</h2>
        <div className="mt-3 space-y-3">
          {sec === "crm" ? <ResultNotice sp={sp} /> : null}
          {!crmRes.ok ? <Notice tone="bad">The CRM could not be loaded: {crmRes.reason}</Notice> : (
            <CrmPanel org={d.org.id} account={crmRes.data} notes={notesRes.ok ? notesRes.data : []} now={now} />
          )}
        </div>
      </section>

      <section>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Calls, last 30 days</h2>
        {!dailyRes.ok ? <Notice tone="bad">Daily numbers could not be loaded: {dailyRes.reason}</Notice> : (
          <>
            <p className="mt-1 text-[13px] text-neutral-500">
              {t.calls} calls, {t.minutes} minutes, {t.answered} answered, {t.hangUps} hang-ups (under {HANG_UP_SECONDS} seconds)
              {t.unfinished ? `, ${t.unfinished} with no recorded length` : ""}. {d.callsTotal} calls in total since signup.
            </p>
            <div className={`${card} mt-3 p-5`}>
              <BarChart
                bare
                title="Calls per day"
                points={days.map((x) => ({ label: String(x.day).slice(0, 10), values: { answered: num(x.answered), hang_ups: num(x.hang_ups), unfinished: num(x.unfinished) } }))}
                series={[
                  { key: "answered", name: "Answered", className: "fill-teal-600", swatch: "bg-teal-600" },
                  { key: "hang_ups", name: "Hang-ups", className: "fill-warning", swatch: "bg-warning" },
                  { key: "unfinished", name: "No length", className: "fill-neutral-400", swatch: "bg-neutral-400" },
                ]}
              />
            </div>
          </>
        )}
        {d.recentCalls.length ? (
          <ul className={`${card} mt-3 divide-y divide-neutral-100 text-[13px]`}>
            {d.recentCalls.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-2 p-3">
                <span>{when(c.started_at)}</span>
                <span className={mono}>{c.duration_seconds == null ? "no length" : clock(c.duration_seconds)}</span>
                <span className="text-neutral-600">{c.ended_reason ?? ""}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-neutral-600">No calls yet.</p>}
        <p className="mt-2 text-xs text-neutral-600">Transcripts and caller numbers stay with the customer and are not shown here.</p>
      </section>

      {d.orders.length ? (
        <section>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Number orders</h2>
          <ul className={`${card} mt-3 divide-y divide-neutral-100 text-[13px]`}>
            {d.orders.map((o) => (
              <li key={o.id} className="p-3">
                {formatPhone(o.e164)}: {o.status}, {when(o.updated_at)}{o.error ? <span className="text-neutral-600"> ({o.error})</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <OrgUsageSection res={usageRes} orgId={d.org.id} orgName={d.org.name} done={sp.usage_done} error={sp.usage_error} />

      <section id="actions" className="scroll-mt-6">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Staff actions</h2>
        <p className="mt-1 text-sm text-neutral-600">
          Each action asks for a reason and a confirmation, and is written to the audit trail with your account. None of them touches Stripe or charges anyone.
        </p>
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          <form action={adminAction} className={`${card} space-y-3 p-4`}>
            <h3 className="font-medium">Extend trial</h3>
            <input type="hidden" name="org" value={d.org.id} />
            <input type="hidden" name="kind" value="extend_trial" />
            {b?.plan === "trial" && !inForce ? (
              <>
                <p className="text-sm text-neutral-600">Days are added to the end date, or to today if the trial already ended.</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ext-days" className={label}>Days (0 to 90)</label>
                    <input id="ext-days" name="days" type="number" min={0} max={90} defaultValue={7} className={`${input} mt-1`} />
                  </div>
                  <div>
                    <label htmlFor="ext-calls" className={label}>More calls (0 to 1000)</label>
                    <input id="ext-calls" name="extra_calls" type="number" min={0} max={1000} defaultValue={0} className={`${input} mt-1`} />
                  </div>
                </div>
                <Reason id="ext-note" />
                {inForce ? (
                  <div>
                    <label htmlFor="extend-name" className={label}>Paying customer. Type the name to confirm: {d.org.name}</label>
                    <input id="extend-name" name="confirm_name" required autoComplete="off" className={`${input} mt-1`} />
                  </div>
                ) : null}
                <Confirm text={`I want to extend the trial of ${d.org.name}.`} />
                <SubmitButton className={btn} pendingText="Saving...">Extend trial</SubmitButton>
              </>
            ) : <p className="text-sm text-neutral-600">Only for an organization on a free trial that does not pay through Stripe.</p>}
          </form>

          <form action={adminAction} className={`${card} space-y-3 p-4`}>
            <h3 className="font-medium">Pilot or trial</h3>
            <input type="hidden" name="org" value={d.org.id} />
            <input type="hidden" name="kind" value="set_plan" />
            {!b ? <p className="text-sm text-neutral-600">No billing row to change.</p> : inForce ? (
              <p className="text-sm text-neutral-600">This organization has a Stripe subscription in force ({b.status}). Plan changes for paying customers happen in Stripe, by the owner.</p>
            ) : b.plan === "pilot" ? (
              <>
                <input type="hidden" name="plan" value="trial" />
                <p className="text-sm text-neutral-600">Ends the pilot. The organization gets a fresh free trial and then needs to subscribe.</p>
                <div>
                  <label htmlFor="plan-days" className={label}>Trial length in days (1 to 90)</label>
                  <input id="plan-days" name="days" type="number" min={1} max={90} defaultValue={14} required className={`${input} mt-1`} />
                </div>
                <Reason id="plan-note" />
                <Confirm text={`I want to move ${d.org.name} from pilot to a free trial.`} />
                <SubmitButton className={btn} pendingText="Saving...">Switch to trial</SubmitButton>
              </>
            ) : (
              <>
                <input type="hidden" name="plan" value="pilot" />
                <p className="text-sm text-neutral-600">Pilot organizations are run by staff and answer calls without paying.</p>
                <Reason id="plan-note" />
                <Confirm text={`I want to move ${d.org.name} to the pilot plan.`} />
                <SubmitButton className={btn} pendingText="Saving...">Switch to pilot</SubmitButton>
              </>
            )}
          </form>

          <form action={adminAction} className={`${card} space-y-3 p-4 ${suspended ? "" : "border-danger/40"}`}>
            <h3 className="font-medium">{suspended ? "Reactivate" : "Suspend"}</h3>
            <input type="hidden" name="org" value={d.org.id} />
            <input type="hidden" name="kind" value="set_status" />
            <input type="hidden" name="status" value={suspended ? "active" : "disabled"} />
            {suspended ? (
              <>
                <p className="text-sm text-neutral-600">Calls are answered again, if the billing state allows it.</p>
                <Reason id="status-note" />
                {inForce ? (
                  <div>
                    <label htmlFor="reactivate-name" className={label}>Paying customer. Type the name to confirm: {d.org.name}</label>
                    <input id="reactivate-name" name="confirm_name" required autoComplete="off" className={`${input} mt-1`} />
                  </div>
                ) : null}
                <Confirm text={`I want to reactivate ${d.org.name}.`} />
                <SubmitButton className={btn} pendingText="Saving...">Reactivate</SubmitButton>
              </>
            ) : (
              <>
                <p className="text-sm text-neutral-600">
                  Calls to this organization&apos;s number get the neutral fallback greeting until it is reactivated. A Stripe subscription keeps running: cancel it in Stripe if needed.
                </p>
                <Reason id="status-note" />
                <div>
                  <label htmlFor="status-name" className={label}>Type the name to confirm: {d.org.name}</label>
                  <input id="status-name" name="confirm_name" required autoComplete="off" className={`${input} mt-1`} />
                </div>
                <Confirm text={`I want to suspend ${d.org.name}.`} />
                <SubmitButton className={btnDanger} pendingText="Saving...">Suspend</SubmitButton>
              </>
            )}
          </form>
        </div>
      </section>

      <section id="features" className="scroll-mt-6">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Features</h2>
        <p className="mt-1 text-sm text-neutral-600">Turn single features off for this customer. Everything is on unless turned off here.</p>
        {sec === "features" ? <div className="mt-3"><ResultNotice sp={sp} /></div> : null}
        {!featRes.ok ? <div className="mt-3"><Notice tone="bad">Features could not be loaded: {featRes.reason}</Notice></div> : (
          <form action={saveFeatures} className={`${card} mt-3 space-y-3 p-4`}>
            <input type="hidden" name="org" value={d.org.id} />
            <ul className="space-y-2">
              {FEATURES.map(([key, name, help]) => (
                <li key={key}>
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" name="on" value={key} defaultChecked={!off.has(key)} className="mt-0.5 size-4" />
                    <span><span className="font-medium">{name}</span> <span className="text-neutral-600">{help}</span></span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <label htmlFor="feat-note" className={label}>Reason (kept in the audit trail)</label>
                <input id="feat-note" name="note" required minLength={3} maxLength={500} className={`${input} mt-1`} />
              </div>
              <SubmitButton className={btn} pendingText="Saving...">Save features</SubmitButton>
            </div>
            {inForce ? (
              <div>
                <label htmlFor="features-name" className={label}>Paying customer. Type the name to confirm: {d.org.name}</label>
                <input id="features-name" name="confirm_name" required autoComplete="off" className={`${input} mt-1`} />
              </div>
            ) : null}
            <ConfirmBox text={`I want to change the features of ${d.org.name}.`} />
          </form>
        )}
      </section>

      <section>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Audit trail</h2>
        {d.audit.length ? (
          <ul className={`${card} mt-3 divide-y divide-neutral-100 text-[13px]`}>
            {d.audit.map((a) => (
              <li key={a.id} className="grid gap-1 p-3 sm:grid-cols-[13rem_1fr]">
                <span className="text-neutral-600">{when(a.created_at)}</span>
                <div>
                  <div><span className="font-medium">{actionLabel(a.action)}</span> <span className="text-neutral-600">by {who(a.actor_user_id)}</span></div>
                  <Change detail={a.detail ?? {}} />
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-neutral-600">No events yet.</p>}
        <p className="mt-2 text-xs text-neutral-600">The 50 most recent events. <Link className={link} href={`/admin/activity?org=${d.org.id}`}>See all</Link></p>
      </section>
    </main>
  );
}
