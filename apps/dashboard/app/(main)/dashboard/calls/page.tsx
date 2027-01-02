import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { CallDetail, callerName, endedText, lengthOf, TagChips, when, type CallFull, type CallSummary } from "@/components/call-detail";
import { EmptyState, PageHeader } from "@/components/page";
import { btnSmall, input, pill, segment, segmentItem } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { LiveCall } from "@/components/live-call";
import { CheckCall } from "@/components/check-call";
import { callsToCheck } from "@/lib/server/review";

export async function generateMetadata() {
  return { title: (await getT()).t("calls.title") };
}

const ID = /^[0-9a-f-]{36}$/i;

// An inbox: the list on the left, the chosen call on the right. On a phone the list and the call
// take turns, and "All calls" goes back to the list.
const PAGE = 50;

export default async function Calls({ searchParams }: { searchParams: Promise<{ id?: string; check?: string; q?: string; page?: string }> }) {
  const sp = await searchParams;
  // Search: words in the summary, or digits of the caller's number. Characters that change the
  // query's meaning are dropped, never passed through.
  const q = (sp.q ?? "").replace(/[%,()*\\]/g, " ").trim().slice(0, 100);
  const digits = q.replace(/\D/g, "");
  const page = Math.max(0, Math.min(200, Number.parseInt(sp.page ?? "0", 10) || 0));
  const picked = sp.id && ID.test(sp.id) ? sp.id : null;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  let query = supabase
    .from("calls")
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, direction")
    .order("started_at", { ascending: false });
  if (q && digits.length >= 3 && digits.length === q.replace(/[\s()+-]/g, "").length) {
    query = query.ilike("caller_e164", `%${digits}%`);
  } else if (q) {
    // Words: the summary, or a caller whose learned name matches.
    const { data: byName } = await supabase.from("callers").select("e164").ilike("name", `%${q}%`).limit(50);
    const nums = (byName ?? []).map((r) => r.e164 as string).filter((n) => /^\+?\d+$/.test(n));
    query = nums.length ? query.or(`summary.ilike.%${q}%,caller_e164.in.(${nums.join(",")})`) : query.ilike("summary", `%${q}%`);
  }
  // One more than a page, to know whether there is a next page.
  const { data: fetched } = await query.range(page * PAGE, page * PAGE + PAGE);
  const hasMore = (fetched?.length ?? 0) > PAGE;
  const data = (fetched ?? []).slice(0, PAGE);
  const listHref = (over: { page?: number; q?: string; check?: boolean }) => {
    const u = new URLSearchParams();
    const qq = over.q ?? q;
    if (qq) u.set("q", qq);
    if (over.check ?? sp.check === "1") u.set("check", "1");
    if (over.page) u.set("page", String(over.page));
    const str = u.toString();
    return str ? `/dashboard/calls?${str}` : "/dashboard/calls";
  };
  const toCheck = await callsToCheck(supabase);
  const onlyCheck = sp.check === "1";
  const all = (data ?? []) as Array<CallSummary & { direction?: string | null }>;
  const calls = onlyCheck ? all.filter((c) => toCheck.has(c.id)) : all;
  // Names the receptionist learned, so the list reads as people rather than numbers.
  const numbers = [...new Set(calls.map((c) => c.caller_e164).filter(Boolean))] as string[];
  const { data: known } = numbers.length ? await supabase.from("callers").select("e164, name").in("e164", numbers) : { data: [] };
  const names = new Map((known ?? []).filter((k) => k.name).map((k) => [k.e164 as string, k.name as string]));
  // With nothing picked, wide screens open the newest call so the panel is never blank.
  const openId = picked ?? calls[0]?.id ?? null;
  const { data: open } = openId
    ? await supabase
        .from("calls")
        .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, transcript, direction")
        .eq("id", openId)
        .maybeSingle()
    : { data: null };

  return (
    <div>
      <PageHeader title={t("calls.title")} actions={calls.length ? <a href="/dashboard/export/calls" className={btnSmall}>{t("common.downloadCsv")}</a> : null}>
        {t("calls.intro")}
      </PageHeader>
      {all.length || q || page ? (
        <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label={t("review.filter")} className={segment}>
          <Link href={listHref({ check: false, page: 0 })} className={segmentItem(!onlyCheck)} aria-current={!onlyCheck ? "page" : undefined}>{t("calls.all")}</Link>
          <Link href={listHref({ check: true, page: 0 })} className={segmentItem(onlyCheck)} aria-current={onlyCheck ? "page" : undefined}>
            {t("review.toCheck")}{toCheck.size ? ` (${toCheck.size})` : ""}
          </Link>
        </nav>
        <form role="search" action="/dashboard/calls" className="flex w-full min-w-0 gap-2 sm:w-auto sm:max-w-sm sm:flex-1">
          {onlyCheck ? <input type="hidden" name="check" value="1" /> : null}
          <label htmlFor="calls-q" className="sr-only">{t("calls.search")}</label>
          <input id="calls-q" name="q" type="search" defaultValue={q} placeholder={t("calls.searchHint")} className={`${input} !h-11 !py-0`} />
          <button type="submit" className={btnSmall}>{t("calls.searchGo")}</button>
        </form>
        </div>
      ) : null}
      {q && !calls.length ? (
        <EmptyState title={t("calls.noMatchTitle", { q })} action={{ href: listHref({ q: "", page: 0 }), label: t("calls.clearSearch") }}>
          {t("calls.noMatchBody")}
        </EmptyState>
      ) : null}
      {onlyCheck && !calls.length && all.length ? (
        <p className="rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">{t("review.none")}</p>
      ) : q && !calls.length ? null : !calls.length ? (
        <EmptyState title={t("calls.emptyTitle")} action={{ href: "/dashboard/number", label: t("calls.emptyAction") }}>
          {t("calls.emptyBody")}
        </EmptyState>
      ) : (
        <div className="lg:grid lg:h-[calc(100vh-15rem)] lg:min-h-[32rem] lg:grid-cols-[23rem_1fr] lg:gap-5">
          <nav aria-label={t("calls.title")} className={`overflow-y-auto rounded-3xl border border-line bg-white ${picked ? "hidden lg:block" : ""}`}>
            <ul className="space-y-1 p-3">
              {calls.map((c) => {
                const on = c.id === openId;
                const name = c.caller_e164 ? names.get(c.caller_e164) : undefined;
                return (
                  <li key={c.id}>
                    <Link
                      href={`${listHref({ page })}${listHref({ page }).includes("?") ? "&" : "?"}id=${c.id}`}
                      aria-current={on ? "true" : undefined}
                      className={`flex gap-3 rounded-2xl px-3 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
                        on ? "lg:bg-mint" : "hover:bg-[#f4f7f7]"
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
                          {toCheck.has(c.id) ? <span className={pill.warning}>{t("review.badge")}</span> : null}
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
            {page || hasMore ? (
              <div className="flex items-center justify-between gap-2 border-t border-line p-3 text-sm">
                {page ? <Link href={listHref({ page: page - 1 })} className={btnSmall}>{t("calls.newer")}</Link> : <span />}
                <span className="text-neutral-600">{t("calls.pageN", { n: page + 1 })}</span>
                {hasMore ? <Link href={listHref({ page: page + 1 })} className={btnSmall}>{t("calls.older")}</Link> : <span />}
              </div>
            ) : null}
          </nav>
          <div className={`overflow-y-auto rounded-2xl border border-line bg-white p-6 sm:p-7 ${picked ? "" : "hidden lg:block"}`}>
            {picked ? (
              <Link href={onlyCheck ? "/dashboard/calls?check=1" : "/dashboard/calls"} className={`${btnSmall} mb-5 lg:hidden`}>{onlyCheck ? t("review.backToList") : t("calls.backToAll")}</Link>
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
            {open && toCheck.has(open.id) ? <CheckCall id={open.id} reason={toCheck.get(open.id) ?? ""} locale={locale} /> : null}
            {open?.direction === "outbound" ? <span className={`${pill.idle} mb-3`}>{t("calls.outbound")}</span> : null}
            {open ? (
              <CallDetail call={open as CallFull} name={open.caller_e164 ? names.get(open.caller_e164) : undefined} locale={locale} />
            ) : (
              <p className="text-sm text-neutral-600">{t("calls.notFound")}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
