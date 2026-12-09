import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { CallDetail, callerName, ENDED, lengthOf, TagChips, when, type CallFull, type CallSummary } from "@/components/call-detail";
import { EmptyState, PageHeader } from "@/components/page";
import { btnSmall } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { LiveCall } from "@/components/live-call";

export const metadata: Metadata = { title: "Calls" };

const ID = /^[0-9a-f-]{36}$/i;

// An inbox: the list on the left, the chosen call on the right. On a phone the list and the call
// take turns, and "All calls" goes back to the list.
export default async function Calls({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const sp = await searchParams;
  const picked = sp.id && ID.test(sp.id) ? sp.id : null;
  const { supabase, org } = await requireOrg();
  const { data } = await supabase
    .from("calls")
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags")
    .order("started_at", { ascending: false })
    .limit(100);
  const calls = (data ?? []) as CallSummary[];
  // Names the receptionist learned, so the list reads as people rather than numbers.
  const numbers = [...new Set(calls.map((c) => c.caller_e164).filter(Boolean))] as string[];
  const { data: known } = numbers.length ? await supabase.from("callers").select("e164, name").in("e164", numbers) : { data: [] };
  const names = new Map((known ?? []).filter((k) => k.name).map((k) => [k.e164 as string, k.name as string]));
  // With nothing picked, wide screens open the newest call so the panel is never blank.
  const openId = picked ?? calls[0]?.id ?? null;
  const { data: open } = openId
    ? await supabase
        .from("calls")
        .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, transcript")
        .eq("id", openId)
        .maybeSingle()
    : { data: null };

  return (
    <div>
      <PageHeader title="Calls" actions={calls.length ? <a href="/dashboard/export/calls" className={btnSmall}>Download CSV</a> : null}>
        Every call with a summary and what was said. Audio is not recorded.
      </PageHeader>
      {!calls.length ? (
        <EmptyState title="No calls yet" action={{ href: "/dashboard/number", label: "Check your phone number" }}>
          When someone calls your receptionist, the call shows up here with a summary. Make sure your number is set up and forwarded.
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(11,16,21,0.04)] lg:grid lg:h-[calc(100vh-13rem)] lg:min-h-[32rem] lg:grid-cols-[23rem_1fr]">
          <nav aria-label="Calls" className={`overflow-y-auto border-neutral-200 lg:border-e ${picked ? "hidden lg:block" : ""}`}>
            <ul className="space-y-0.5 p-2">
              {calls.map((c) => {
                const on = c.id === openId;
                const name = c.caller_e164 ? names.get(c.caller_e164) : undefined;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/dashboard/calls?id=${c.id}`}
                      aria-current={on ? "true" : undefined}
                      className={`flex gap-3 rounded-lg px-3 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
                        on ? "lg:bg-neutral-100" : "hover:bg-neutral-50"
                      }`}
                    >
                      <Avatar name={name} seed={c.caller_e164} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-sm font-medium" dir="auto">{name ?? callerName(c)}</span>
                          <time dateTime={c.started_at} className="shrink-0 text-xs text-slate">{when(c.started_at)}</time>
                        </span>
                        {name && c.caller_e164 ? <span className="block font-mono text-xs tabular-nums text-slate">{formatPhone(c.caller_e164)}</span> : null}
                        <span className="mt-0.5 line-clamp-2 text-sm text-neutral-600" dir="auto">
                          {c.summary ?? ENDED[c.ended_reason ?? ""] ?? "No summary"}
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] tabular-nums text-slate">{lengthOf(c.duration_seconds)}</span>
                          <TagChips tags={c.tags} />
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
              <Link href="/dashboard/calls" className={`${btnSmall} mb-5 lg:hidden`}>Back to all calls</Link>
            ) : null}
            {open && open.duration_seconds == null && Date.now() - Date.parse(open.started_at) < 90 * 60_000 ? (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-medium text-teal-800">
                  <span aria-hidden className="hj-pulse h-2 w-2 rounded-full bg-teal-500" />
                  This call is happening now
                </span>
                <LiveCall callId={open.id} canTakeOver={canManage(org.role)} />
              </div>
            ) : null}
            {open ? (
              <CallDetail call={open as CallFull} name={open.caller_e164 ? names.get(open.caller_e164) : undefined} />
            ) : (
              <p className="text-sm text-neutral-600">That call was not found. Pick one from the list.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
