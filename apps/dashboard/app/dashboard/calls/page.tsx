import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { CallDetail, callerName, endedText, lengthOf, TagChips, when, type CallFull, type CallSummary } from "@/components/call-detail";
import { EmptyState, PageHeader } from "@/components/page";
import { InboxKeys } from "@/components/inbox-keys";
import { Pager } from "@/components/pager";
import { btnQuiet, btnSmall, input, label, pill } from "@/components/ui";
import { TAG_LABELS } from "@/lib/core/csv";
import { callFilterHref, dayStart, ENDED_KEYS, hasFilters, nextDay, pageCount, pageRange, parseCallFilter, PAGE_SIZE } from "@/lib/core/lists";
import { formatPhone } from "@/lib/core/phone";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { LiveCall } from "@/components/live-call";

export async function generateMetadata() {
  return { title: (await getT()).t("calls.title") };
}

const ID = /^[0-9a-f-]{36}$/i;

// An inbox: the list on the left, the chosen call on the right. On a phone the list and the call
// take turns, and "All calls" goes back to the list.
export default async function Calls({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const picked = sp.id && ID.test(sp.id) ? sp.id : null;
  const filter = parseCallFilter(sp);
  const filtered = hasFilters(filter);
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const { data: cfg } = await supabase.from("receptionist_configs").select("timezone").maybeSingle();
  const timeZone = cfg?.timezone || "UTC";
  let query = supabase
    .from("calls")
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, direction", { count: "exact" })
    .order("started_at", { ascending: false });
  if (filter.from) query = query.gte("started_at", dayStart(filter.from, timeZone));
  if (filter.to) query = query.lt("started_at", dayStart(nextDay(filter.to), timeZone));
  if (filter.tag) query = query.contains("tags", [filter.tag]);
  if (filter.ended) query = query.eq("ended_reason", filter.ended);
  if (filter.caller) query = query.ilike("caller_e164", `%${filter.caller}%`);
  const { data, count } = await query.range(...pageRange(filter.page));
  const calls = (data ?? []) as Array<CallSummary & { direction?: string | null }>;
  const pages = pageCount(count);
  // Names the receptionist learned, so the list reads as people rather than numbers.
  const numbers = [...new Set(calls.map((c) => c.caller_e164).filter(Boolean))] as string[];
  const { data: known } = numbers.length ? await supabase.from("callers").select("e164, name").in("e164", numbers) : { data: [] };
  const names = new Map((known ?? []).filter((k) => k.name).map((k) => [k.e164 as string, k.name as string]));
  // With nothing picked, wide screens open the newest call so the panel is never blank.
  const openId = picked ?? calls[0]?.id ?? null;
  const { data: open } = openId
    ? await supabase
        .from("calls")
        .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, transcript, reply_ms, direction")
        .eq("id", openId)
        .maybeSingle()
    : { data: null };

  return (
    <div>
      <PageHeader title={t("calls.title")} actions={calls.length ? <a href="/dashboard/export/calls" className={btnSmall}>{t("common.downloadCsv")}</a> : null}>
        {t("calls.intro")}
      </PageHeader>
      <details className="mb-5" open={filtered}>
        <summary className="cursor-pointer text-sm font-medium text-neutral-700">Filter calls{filtered ? ` (${count ?? 0} found)` : ""}</summary>
        <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]" role="search" aria-label="Filter calls">
          <div>
            <label htmlFor="f-from" className={label}>From</label>
            <input id="f-from" name="from" type="date" defaultValue={filter.from ?? ""} className={input} />
          </div>
          <div>
            <label htmlFor="f-to" className={label}>To</label>
            <input id="f-to" name="to" type="date" defaultValue={filter.to ?? ""} className={input} />
          </div>
          <div>
            <label htmlFor="f-tag" className={label}>Tag</label>
            <select id="f-tag" name="tag" defaultValue={filter.tag ?? ""} className={input}>
              <option value="">Any tag</option>
              {Object.entries(TAG_LABELS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-ended" className={label}>How it ended</label>
            <select id="f-ended" name="ended" defaultValue={filter.ended ?? ""} className={input}>
              <option value="">Any way</option>
              {ENDED_KEYS.map((key) => <option key={key} value={key}>{endedText(key, t)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-caller" className={label}>Caller number</label>
            <input id="f-caller" name="caller" inputMode="tel" defaultValue={filter.caller ?? ""} placeholder="Part of a number" className={input} />
          </div>
          <div className="flex items-end gap-2">
            <button className={btnSmall}>Apply</button>
            {filtered ? <Link href="/dashboard/calls" className={btnQuiet}>Clear</Link> : null}
          </div>
        </form>
      </details>
      {!calls.length && filtered ? (
        <EmptyState title="No calls match" action={{ href: "/dashboard/calls", label: "Clear filters" }}>
          Try a wider date range or another tag.
        </EmptyState>
      ) : !calls.length ? (
        <EmptyState title={t("calls.emptyTitle")} action={{ href: "/dashboard/number", label: t("calls.emptyAction") }}>
          {t("calls.emptyBody")}
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(11,16,21,0.04)] lg:grid lg:h-[calc(100vh-13rem)] lg:min-h-[32rem] lg:grid-cols-[23rem_1fr]">
          <nav aria-label={t("calls.title")} className={`overflow-y-auto border-neutral-200 lg:border-e ${picked ? "hidden lg:block" : ""}`}>
            <ul className="space-y-0.5 p-2">
              {calls.map((c) => {
                const on = c.id === openId;
                const name = c.caller_e164 ? names.get(c.caller_e164) : undefined;
                return (
                  <li key={c.id}>
                    <Link
                      data-inbox-item
                      href={callFilterHref(filter, { id: c.id })}
                      aria-current={on ? "true" : undefined}
                      className={`flex gap-3 rounded-lg px-3 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
                        on ? "lg:bg-neutral-100" : "hover:bg-neutral-50"
                      }`}
                    >
                      <Avatar name={name} seed={c.caller_e164} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-sm font-medium" dir="auto">{name ?? callerName(c, t)}</span>
                          <time dateTime={c.started_at} className="shrink-0 text-xs text-slate">{when(c.started_at, locale)}</time>
                        </span>
                        {name && c.caller_e164 ? <span className="block font-mono text-xs tabular-nums text-slate">{ltr(formatPhone(c.caller_e164))}</span> : null}
                        <span className="mt-0.5 line-clamp-2 text-sm text-neutral-600" dir="auto">
                          {c.summary ?? endedText(c.ended_reason, t) ?? t("call.noSummary")}
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-2">
                          {c.direction === "outbound" ? <span className={pill.idle}>{t("calls.outbound")}</span> : null}
                          <span className="font-mono text-[11px] tabular-nums text-slate">{lengthOf(c.duration_seconds, t)}</span>
                          <TagChips tags={c.tags} locale={locale} />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="px-3"><InboxKeys /></div>
            <Pager page={filter.page} pages={pages} href={(page) => callFilterHref(filter, { page })} label={`${count ?? 0} calls, ${PAGE_SIZE} per page`} />
          </nav>
          <div className={`overflow-y-auto p-5 sm:p-7 ${picked ? "" : "hidden lg:block"}`}>
            {picked ? (
              <Link href={callFilterHref(filter, {})} className={`${btnSmall} mb-5 lg:hidden`}>{t("calls.backToAll")}</Link>
            ) : null}
            {open && open.direction !== "outbound" && open.duration_seconds == null && Date.now() - Date.parse(open.started_at) < 90 * 60_000 ? (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-medium text-teal-800">
                  <span aria-hidden className="hj-pulse h-2 w-2 rounded-full bg-teal-500" />
                  {t("calls.liveNow")}
                </span>
                <LiveCall callId={open.id} canTakeOver={canManage(org.role)} locale={locale} />
              </div>
            ) : null}
            {open?.direction === "outbound" ? <span className={`${pill.idle} mb-3`}>{t("calls.outbound")}</span> : null}
            {open ? (
              <>
                <div className="mb-4 flex justify-end gap-2 print:hidden">
                  <Link href={`/dashboard/calls/${open.id}`} className={btnSmall}>Open on its own page</Link>
                </div>
                <CallDetail call={open as CallFull} name={open.caller_e164 ? names.get(open.caller_e164) : undefined} locale={locale} />
              </>
            ) : (
              <p className="text-sm text-neutral-600">{t("calls.notFound")}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
