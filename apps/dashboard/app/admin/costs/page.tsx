import type { Metadata } from "next";
import Link from "next/link";
import { removeCost, saveCost } from "@/app/actions/admin-tools";
import { ResultNotice } from "@/components/admin/form-bits";
import { Badge, Card, Empty, PageHeader, Stat, Tabs, card, num, tbody, td, th, thead, trHover, type Tone } from "@/components/admin/kit";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, input } from "@/components/ui";
import { adminCan, parseRate } from "@/lib/core/admin-tools";
import { COST_KINDS, costLines, costSummary, monthBounds, orgUsageCost, usd, type CostRate, type Source } from "@/lib/core/costs";
import { loadOrgRows, loadRevenue, requireAdmin } from "@/lib/server/admin";
import { loadCostRates, loadStripeFees, loadTwilioUsage, loadUsageBetween } from "@/lib/server/costs";

export const metadata: Metadata = { title: "Costs and margin" };
export const dynamic = "force-dynamic";

const SOURCE: Record<Source, { label: string; tone: Tone; help: string }> = {
  actual: { label: "Actual", tone: "success", help: "Read from the provider's own billing" },
  estimate: { label: "Estimate", tone: "warning", help: "Your usage times a rate you entered below" },
  fixed: { label: "Fixed", tone: "neutral", help: "A monthly amount you entered below" },
};
const KIND_LABEL = Object.fromEntries(COST_KINDS) as Record<string, string>;
const minutesText = (m: number) => m.toLocaleString("en-US", { maximumFractionDigits: 1 });
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

// What running Hajib costs, month by month. Twilio and Stripe fees are read from their billing;
// LiveKit and other services have no bill this server can read, so they are estimated from the
// rates the owner types in, and every line is labeled with where its number came from.
export default async function AdminCosts({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireAdmin();
  const sp = await searchParams;
  const offset = sp.m === "last" ? 1 : 0;
  const now = Date.now();
  const m = monthBounds(now, offset);
  const canEdit = adminCan(role, "settings");

  const [orgRes, usageRes, ratesRes, twilioRes, feesRes] = await Promise.all([
    loadOrgRows(30),
    loadUsageBetween(m.from, offset === 0 ? new Date(now).toISOString() : m.to),
    loadCostRates(),
    loadTwilioUsage(offset as 0 | 1),
    loadStripeFees(m.from, offset === 0 ? new Date(now).toISOString() : m.to),
  ]);
  const orgs = orgRes.ok ? orgRes.data : [];
  const subIds = new Set(orgs.map((r) => r.stripe_subscription_id).filter((x): x is string => !!x));
  const revenueRes = orgRes.ok ? await loadRevenue(subIds) : null;
  const revenueMonth = revenueRes?.ok && revenueRes.data.currency === "usd" ? revenueRes.data.months.find((x) => x.month === m.key) : undefined;
  const revenueUsd = revenueMonth ? revenueMonth.cents / 100 : null;

  const usage = usageRes.ok ? usageRes.data : [];
  const seconds = usage.reduce((a, u) => a + u.seconds, 0);
  const minutes = seconds / 60;
  const calls = usage.reduce((a, u) => a + u.calls, 0);

  const rates: CostRate[] = ratesRes.ok ? ratesRes.data : [];
  // The older single voice rate in the environment still counts if no per-minute rate is entered here.
  const envRate = parseRate(process.env.VOICE_COST_PER_MINUTE_USD);
  const usedRates = envRate != null && !rates.some((r) => r.kind === "per_minute")
    ? [...rates, { id: "env", label: "Voice cost (VOICE_COST_PER_MINUTE_USD)", provider: "Environment", kind: "per_minute" as const, amountUsd: envRate }]
    : rates;

  const twilioUsd = twilioRes.ok ? twilioRes.data.totalUsd : null;
  const feesUsd = feesRes.ok ? feesRes.data.usd : null;
  const lines = costLines({ minutes, calls, twilioUsd, stripeFeesUsd: feesUsd, rates: usedRates, partialMonth: m.partial ? { daysSoFar: m.daysSoFar, daysIn: m.daysIn } : null });
  const sum = costSummary(lines, revenueUsd, minutes, calls);
  const sorted = [...lines].sort((a, b) => b.usd - a.usd);
  const biggest = sorted[0]?.usd ?? 0;

  const names = new Map(orgs.map((o) => [o.organization_id, o.name]));
  const perOrg = usage
    .map((u) => {
      const mins = u.seconds / 60;
      const cost = orgUsageCost({ minutes: mins, calls: u.calls }, usedRates, twilioUsd, minutes);
      return { id: u.organizationId, name: names.get(u.organizationId) ?? "Unknown organization", calls: u.calls, minutes: mins, cost };
    })
    .sort((a, b) => b.cost - a.cost || b.minutes - a.minutes)
    .slice(0, 50);

  const missing: string[] = [];
  if (!twilioRes.ok) missing.push(`Twilio: ${twilioRes.reason}`);
  if (!feesRes.ok) missing.push(`Stripe fees: ${feesRes.reason}`);
  if (!usageRes.ok) missing.push(usageRes.reason);
  if (!ratesRes.ok) missing.push(ratesRes.reason);
  if (revenueRes && !revenueRes.ok) missing.push(`Revenue: ${revenueRes.reason}`);

  return (
    <main className="space-y-6">
      <PageHeader
        title="Costs and margin"
        description={`${m.label}${m.partial ? `, day ${m.daysSoFar} of ${m.daysIn}` : ""}. Every number says where it came from: actual from the provider's bill, or an estimate from your own rates.`}
        actions={<Tabs items={[{ href: "/admin/costs", label: "This month", on: offset === 0 }, { href: "/admin/costs?m=last", label: "Last month", on: offset === 1 }]} />}
      />
      <ResultNotice sp={sp} />
      {missing.length ? (
        <Notice tone="warn">
          <span className="font-medium">Some sources could not be read, so they are left out of the totals:</span>
          <ul className="mt-1 list-disc pl-5">{missing.map((x) => <li key={x}>{x}</li>)}</ul>
        </Notice>
      ) : null}

      {!usedRates.some((r) => /livekit/i.test(`${r.label} ${r.provider}`)) ? (
        <Notice tone="warn">
          <span className="font-medium">LiveKit is not counted yet.</span> LiveKit has no bill this panel can read. Enter your LiveKit price per agent minute
          under <a href="#rates" className="underline">Your rates</a> (from your LiveKit Cloud invoice or plan page), and it is multiplied by the {minutesText(minutes)} call minutes counted here.
        </Notice>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat size="lg" icon="money" label="Revenue" value={revenueUsd == null ? "Not available" : usd(revenueUsd)} hint={revenueMonth ? `${revenueMonth.invoices} paid invoices, from Stripe` : "Paid Hajib invoices, from Stripe"} />
        <Stat size="lg" icon="alert" label="Total costs" value={usd(sum.total)} hint={`${usd(sum.bySource.actual)} actual, ${usd(sum.bySource.estimate + sum.bySource.fixed)} from your rates`} />
        <Stat size="lg" icon="spark" label="Margin" value={sum.margin == null ? "Not available" : usd(sum.margin)} hint={sum.marginShare == null ? "Needs revenue" : `${pct(sum.marginShare)} of revenue`} />
        <Stat size="lg" icon="phone" label="Cost per call minute" value={sum.perMinute == null ? "No calls" : usd(sum.perMinute, 4)} hint={`${minutesText(minutes)} minutes, ${calls.toLocaleString("en-US")} calls${sum.perCall == null ? "" : `, ${usd(sum.perCall)} a call`}`} />
      </section>

      <Card flush title="Where the money goes" description="Each provider for the month, biggest first.">
        {sorted.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className={thead}>
                <tr><th className={th}>Cost</th><th className={th}>Source</th><th className={th}>How it is worked out</th><th className={`${th} text-right`}>Amount</th><th className={`${th} w-40`}>Share</th></tr>
              </thead>
              <tbody className={tbody}>
                {sorted.map((l) => (
                  <tr key={l.label} className={trHover}>
                    <td className={td}><div className="font-medium text-carbon">{l.label}</div>{l.provider ? <div className="text-[12px] text-neutral-500">{l.provider}</div> : null}</td>
                    <td className={td}><span title={SOURCE[l.source].help}><Badge tone={SOURCE[l.source].tone}>{SOURCE[l.source].label}</Badge></span></td>
                    <td className={`${td} text-[13px] text-neutral-600`}>{l.detail}</td>
                    <td className={`${td} ${num} text-right font-medium text-carbon`}>{usd(l.usd)}</td>
                    <td className={td}>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                        <div className="h-full rounded-full bg-teal-500" style={{ width: `${biggest ? (l.usd / biggest) * 100 : 0}%` }} />
                      </div>
                      <div className={`${num} mt-1 text-[11px] text-neutral-500`}>{sum.total ? pct(l.usd / sum.total) : "0%"}</div>
                    </td>
                  </tr>
                ))}
                <tr className="bg-neutral-25">
                  <td className={`${td} font-semibold text-carbon`} colSpan={3}>Total</td>
                  <td className={`${td} ${num} text-right font-semibold text-carbon`}>{usd(sum.total)}</td>
                  <td className={td} />
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><Empty title="No costs to show yet" icon="money">Connect Twilio and Stripe, or enter your rates below.</Empty></div>
        )}
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-neutral-100 px-5 py-3 text-[12px] text-neutral-500">
          {(Object.keys(SOURCE) as Source[]).map((s) => <span key={s} className="flex items-center gap-1.5"><Badge tone={SOURCE[s].tone}>{SOURCE[s].label}</Badge>{SOURCE[s].help}</span>)}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card flush title="Twilio bill" description="Read from Twilio's usage records. Lines overlap (calls includes inbound calls), so only the total is added to costs.">
          {twilioRes.ok ? (
            twilioRes.data.items.length ? (
              <table className="w-full text-sm">
                <thead className={thead}><tr><th className={th}>Item</th><th className={th}>Usage</th><th className={`${th} text-right`}>Amount</th></tr></thead>
                <tbody className={tbody}>
                  {twilioRes.data.items.slice(0, 12).map((i) => (
                    <tr key={i.category} className={trHover}>
                      <td className={`${td} text-carbon`}>{i.description || i.category}</td>
                      <td className={`${td} ${num} text-neutral-600`}>{i.usage}</td>
                      <td className={`${td} ${num} text-right`}>{usd(i.usd)}</td>
                    </tr>
                  ))}
                  <tr className="bg-neutral-25"><td className={`${td} font-semibold`} colSpan={2}>Twilio total</td><td className={`${td} ${num} text-right font-semibold`}>{usd(twilioRes.data.totalUsd)}</td></tr>
                </tbody>
              </table>
            ) : <div className="p-5"><Empty title="Nothing billed for this month yet" /></div>
          ) : <div className="p-5 text-sm text-neutral-600">{twilioRes.reason}</div>}
        </Card>

        <Card title="Stripe fees" description="Every processing fee on this Stripe account in the month, read from Stripe.">
          {feesRes.ok ? (
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-neutral-500">Fees</dt><dd className={`${num} mt-1 text-[22px] font-semibold text-carbon`}>{usd(feesRes.data.usd)}</dd></div>
              <div><dt className="text-neutral-500">Transactions</dt><dd className={`${num} mt-1 text-[22px] font-semibold text-carbon`}>{feesRes.data.transactions.toLocaleString("en-US")}</dd></div>
              {revenueUsd ? <div className="col-span-2 text-[13px] text-neutral-600">That is {pct(feesRes.data.usd / revenueUsd)} of Hajib revenue for the month.</div> : null}
              {feesRes.data.otherCurrency ? <div className="col-span-2 text-[13px] text-warning-text">{feesRes.data.otherCurrency} fees in other currencies are not counted.</div> : null}
              <div className="col-span-2 text-[12px] text-neutral-500">If this Stripe account also takes payments for something else, those fees are included here too.</div>
            </dl>
          ) : <p className="text-sm text-neutral-600">{feesRes.reason}</p>}
        </Card>
      </div>

      <Card flush title="Cost by organization" description="Usage cost only: the organization's minutes and calls at your rates, plus its share of the Twilio bill by minutes. Fixed monthly costs and Stripe fees are not split.">
        {perOrg.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className={thead}><tr><th className={th}>Organization</th><th className={`${th} text-right`}>Calls</th><th className={`${th} text-right`}>Minutes</th><th className={`${th} text-right`}>Usage cost</th><th className={`${th} text-right`}>Per minute</th></tr></thead>
              <tbody className={tbody}>
                {perOrg.map((o) => (
                  <tr key={o.id} className={trHover}>
                    <td className={td}><Link href={`/admin/orgs/${o.id}`} className="font-medium text-carbon hover:underline">{o.name}</Link></td>
                    <td className={`${td} ${num} text-right`}>{o.calls.toLocaleString("en-US")}</td>
                    <td className={`${td} ${num} text-right`}>{minutesText(o.minutes)}</td>
                    <td className={`${td} ${num} text-right font-medium`}>{usd(o.cost)}</td>
                    <td className={`${td} ${num} text-right text-neutral-600`}>{o.minutes ? usd(o.cost / o.minutes, 4) : "No minutes"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="p-5"><Empty title="No calls in this month" icon="phone" /></div>}
      </Card>

      <section id="rates" className={`${card} p-5`}>
        <h2 className="text-[15px] font-semibold text-carbon">Your rates</h2>
        <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-neutral-600">
          LiveKit, the speech and language models, and hosting have no bill this panel can read. Copy the price from each invoice here: per call minute (for example LiveKit agent minutes),
          per call, or per month (for example a hosting plan). These lines are shown as estimates. Changes go into the activity feed.
        </p>
        <div className="mt-4 space-y-2">
          {rates.length ? rates.map((r) => (
            canEdit ? (
              <div key={r.id} className="flex flex-wrap items-end gap-2 rounded-xl border border-neutral-200 p-3">
                <form action={saveCost} className="flex flex-1 flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <RateFields r={r} />
                  <SubmitButton className={btnSmall} pendingText="Saving">Save</SubmitButton>
                </form>
                <form action={removeCost}>
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton className={`${btnSmall} text-danger-text`} pendingText="Removing">Remove</SubmitButton>
                </form>
              </div>
            ) : (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3 text-sm">
                <span><span className="font-medium text-carbon">{r.label}</span> <span className="text-neutral-500">{r.provider}</span></span>
                <span className={num}>{usd(r.amountUsd, 4)} {KIND_LABEL[r.kind].toLowerCase()}</span>
              </div>
            )
          )) : <p className="text-sm text-neutral-500">No rates entered yet.</p>}
          {envRate != null && !rates.some((r) => r.kind === "per_minute") ? (
            <p className="text-[12px] text-neutral-500">Using VOICE_COST_PER_MINUTE_USD ({usd(envRate, 4)} a minute) until you enter a per-minute rate here.</p>
          ) : null}
        </div>
        {canEdit ? (
          <form action={saveCost} className="mt-4 flex flex-wrap items-end gap-2 rounded-xl border border-dashed border-neutral-300 p-3">
            <RateFields />
            <SubmitButton className={btnSmall} pendingText="Adding">Add cost</SubmitButton>
          </form>
        ) : <p className="mt-3 text-[12px] text-neutral-500">Your staff role can view rates but not change them.</p>}
      </section>
    </main>
  );
}

function RateFields({ r }: { r?: CostRate }) {
  const field = `${input} h-9 py-1 text-sm`;
  return (
    <>
      <label className="min-w-[160px] flex-1 text-[12px] text-neutral-500">Name
        <input name="label" required minLength={2} maxLength={80} defaultValue={r?.label} placeholder="LiveKit agent minutes" className={`${field} mt-1`} />
      </label>
      <label className="w-36 text-[12px] text-neutral-500">Provider
        <input name="provider" maxLength={40} defaultValue={r?.provider} placeholder="LiveKit" className={`${field} mt-1`} />
      </label>
      <label className="w-40 text-[12px] text-neutral-500">Charged
        <select name="kind" defaultValue={r?.kind ?? "per_minute"} className={`${field} mt-1`}>
          {COST_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <label className="w-32 text-[12px] text-neutral-500">Amount (USD)
        <input name="amount" required inputMode="decimal" defaultValue={r ? String(r.amountUsd) : ""} className={`${field} mt-1`} />
      </label>
    </>
  );
}
