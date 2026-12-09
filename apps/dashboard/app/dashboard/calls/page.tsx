import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { CallDetail, callerName, endedText, lengthOf, TagChips, when, type CallFull, type CallSummary } from "@/components/call-detail";
import { EmptyState, PageHeader } from "@/components/page";
import { btnSmall, pill, segment, segmentItem } from "@/components/ui";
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
export default async function Calls({ searchParams }: { searchParams: Promise<{ id?: string; check?: string }> }) {
  const sp = await searchParams;
  const picked = sp.id && ID.test(sp.id) ? sp.id : null;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const { data } = await supabase
    .from("calls")
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, direction")
    .order("started_at", { ascending: false })
    .limit(100);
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
      {all.length ? (
        <nav aria-label={t("review.filter")} className={`${segment} mb-4`}>
          <Link href="/dashboard/calls" className={segmentItem(!onlyCheck)} aria-current={!onlyCheck ? "page" : undefined}>{t("calls.all")}</Link>
          <Link href="/dashboard/calls?check=1" className={segmentItem(onlyCheck)} aria-current={onlyCheck ? "page" : undefined}>
            {t("review.toCheck")}{toCheck.size ? ` (${toCheck.size})` : ""}
          </Link>
        </nav>
      ) : null}
      {onlyCheck && !calls.length && all.length ? (
        <p className="rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-600">{t("review.none")}</p>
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
                      href={`/dashboard/calls?${onlyCheck ? "check=1&" : ""}id=${c.id}`}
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
          </nav>
          <div className={`overflow-y-auto p-5 sm:p-7 ${picked ? "" : "hidden lg:block"}`}>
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
