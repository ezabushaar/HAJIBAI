import type { Metadata } from "next";
import Link from "next/link";
import { CallDetail, callerName, ENDED, lengthOf, TagChips, when, type CallFull, type CallSummary } from "@/components/call-detail";
import { EmptyState, PageHeader } from "@/components/page";
import { link } from "@/components/ui";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calls" };

const ID = /^[0-9a-f-]{36}$/i;

// An inbox: the list on the left, the chosen call on the right. On a phone the list and the call
// take turns, and "All calls" goes back to the list.
export default async function Calls({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const sp = await searchParams;
  const picked = sp.id && ID.test(sp.id) ? sp.id : null;
  const { supabase } = await requireOrg();
  const { data } = await supabase
    .from("calls")
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags")
    .order("started_at", { ascending: false })
    .limit(100);
  const calls = (data ?? []) as CallSummary[];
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
      <PageHeader title="Calls">
        Every call with the caller&apos;s number, a summary and what was said. Audio is not recorded.{" "}
        <a href="/dashboard/export/calls" className={link}>Download as a spreadsheet (CSV)</a>
      </PageHeader>
      {!calls.length ? (
        <EmptyState title="No calls yet" action={{ href: "/dashboard/number", label: "Check your phone number" }}>
          When someone calls your receptionist, the call shows up here with a summary. Make sure your number is set up and forwarded.
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-lg border border-neutral-200 lg:grid lg:h-[calc(100vh-12rem)] lg:min-h-[32rem] lg:grid-cols-[22rem_1fr]">
          <nav aria-label="Calls" className={`overflow-y-auto border-neutral-200 lg:border-e ${picked ? "hidden lg:block" : ""}`}>
            <ul className="divide-y divide-neutral-200">
              {calls.map((c) => {
                const on = c.id === openId;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/dashboard/calls?id=${c.id}`}
                      aria-current={on ? "true" : undefined}
                      className={`block px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${
                        on ? "lg:bg-neutral-100" : "hover:bg-neutral-50"
                      }`}
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <span className={`truncate text-sm font-medium ${c.caller_e164 ? "font-mono tabular-nums" : ""}`}>{callerName(c)}</span>
                        <time dateTime={c.started_at} className="shrink-0 text-xs text-slate">{when(c.started_at)}</time>
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-sm text-neutral-600" dir="auto">
                        {c.summary ?? ENDED[c.ended_reason ?? ""] ?? "No summary"}
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-slate">{lengthOf(c.duration_seconds)}</span>
                        <TagChips tags={c.tags} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className={`overflow-y-auto p-4 sm:p-6 ${picked ? "" : "hidden lg:block"}`}>
            {picked ? (
              <Link href="/dashboard/calls" className={`${link} mb-4 inline-block text-sm lg:hidden`}>All calls</Link>
            ) : null}
            {open ? (
              <CallDetail call={open as CallFull} />
            ) : (
              <p className="text-sm text-neutral-600">That call was not found. Pick one from the list.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
