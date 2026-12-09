import type { Metadata } from "next";
import Link from "next/link";
import { bulkMessages, setMessageStatus } from "@/app/actions/settings";
import { Avatar } from "@/components/avatar";
import { EmptyState, PageHeader } from "@/components/page";
import { InboxKeys } from "@/components/inbox-keys";
import { Pager } from "@/components/pager";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, link, panel, pill, segment, segmentItem } from "@/components/ui";
import { pageCount, pageRange, parsePage } from "@/lib/core/lists";
import { KIND_LABELS, KIND_NEXT } from "@/lib/core/menu";
import { formatPhone } from "@/lib/core/phone";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Messages" };

const VIEWS = [
  ["open", "To do"],
  ["done", "Done"],
] as const;

export default async function Messages({ searchParams }: { searchParams: Promise<{ show?: string; page?: string }> }) {
  const sp = await searchParams;
  const view = sp.show === "done" ? "done" : "open";
  const page = parsePage(sp.page);
  const { supabase } = await requireOrg();
  const base = supabase
    .from("messages")
    .select("id, caller_name, callback_phone, callback_email, body, urgency, status, created_at, kind", { count: "exact" })
    .order("created_at", { ascending: false });
  const { data, count } = await (view === "done" ? base.eq("status", "done") : base.neq("status", "done")).range(...pageRange(page));
  const pages = pageCount(count);
  const pageHref = (n: number) => {
    const qs = new URLSearchParams();
    if (view === "done") qs.set("show", "done");
    if (n > 1) qs.set("page", String(n));
    const s = qs.toString();
    return s ? `/dashboard/messages?${s}` : "/dashboard/messages";
  };

  return (
    <div>
      <PageHeader title="Messages" actions={<a href="/dashboard/export/messages" className={btnSmall}>Download CSV</a>}>
        Messages callers left with your receptionist. Call them back, then mark them done.
      </PageHeader>
      <nav aria-label="Show" className={`${segment} mb-5`}>
        {VIEWS.map(([key, name]) => (
          <Link
            key={key}
            href={key === "open" ? "/dashboard/messages" : "/dashboard/messages?show=done"}
            aria-current={key === view ? "page" : undefined}
            className={segmentItem(key === view)}
          >
            {name}
          </Link>
        ))}
      </nav>
      {!data?.length ? (
        view === "open" ? (
          <EmptyState title="Nothing to do" action={{ href: "/dashboard/settings/calls", label: "Set up call reasons" }}>
            When a caller leaves a message, it appears here with their number. Call reasons tell the receptionist what to ask first.
          </EmptyState>
        ) : (
          <EmptyState title="No finished messages">Messages you mark done move here.</EmptyState>
        )
      ) : (
        <>
        {/* The checkboxes sit inside each message card but belong to this form through form="bulk". */}
        <form id="bulk" action={bulkMessages} className="mb-3 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
          <span>With the ones you tick:</span>
          {view === "open" ? (
            <>
              <SubmitButton name="status" value="done" className={btnSmall} pendingText="Saving...">Mark done</SubmitButton>
              <SubmitButton name="status" value="seen" className={btnSmall} pendingText="Saving...">Mark seen</SubmitButton>
            </>
          ) : (
            <SubmitButton name="status" value="seen" className={btnSmall} pendingText="Saving...">Reopen</SubmitButton>
          )}
        </form>
        <ul className="space-y-3">
          {data.map((m) => {
            const phone = m.callback_phone ? formatPhone(m.callback_phone) : null;
            return (
              <li key={m.id} data-inbox-item tabIndex={-1} className={`${panel} p-4 outline-none focus-visible:ring-2 focus-visible:ring-teal-600 sm:p-5 ${m.status === "new" ? "border-s-4 border-s-teal-500" : ""}`}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" form="bulk" name="id" value={m.id} aria-label={`Select message from ${m.caller_name || "unknown caller"}`} className="mt-3 h-4 w-4 accent-teal-600" />
                  <Avatar name={m.caller_name} seed={m.callback_phone ?? m.id} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold" dir="auto">{m.caller_name || "Unknown caller"}</span>
                        {m.status === "new" ? <span className={pill.live}>New</span> : null}
                        {m.urgency === "urgent" ? <span className={pill.danger}>Urgent</span> : null}
                        {KIND_LABELS[m.kind ?? ""] ? <span className={pill.idle}>{KIND_LABELS[m.kind ?? ""]}</span> : null}
                      </div>
                      <time className="text-xs text-neutral-600" dateTime={m.created_at}>
                        {new Date(m.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      </time>
                    </div>
                    {phone ? <div className="font-mono text-sm tabular-nums text-neutral-600">{phone}</div> : null}
                  </div>
                </div>
                <p className="mt-3 rounded-lg bg-neutral-50 px-4 py-3 text-[15px] leading-relaxed" dir="auto">{m.body}</p>
                {KIND_NEXT[m.kind ?? ""] ? <p className="mt-2 text-xs text-slate">{KIND_NEXT[m.kind ?? ""]}</p> : null}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {m.callback_phone ? (
                      <a href={`tel:${m.callback_phone}`} className={`${btn} h-8 px-3 text-[13px]`}>Call back</a>
                    ) : m.callback_email ? (
                      <a href={`mailto:${m.callback_email}`} className={`${btn} h-8 px-3 text-[13px]`}>Email back</a>
                    ) : (
                      <span className="text-sm text-neutral-600">No contact given</span>
                    )}
                    {m.callback_email && m.callback_phone ? <a href={`mailto:${m.callback_email}`} className={link + " self-center text-sm"}>{m.callback_email}</a> : null}
                  </div>
                  <form action={setMessageStatus} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    {m.status === "new" ? <SubmitButton name="status" value="seen" className={btnSmall} pendingText="Saving...">Mark seen</SubmitButton> : null}
                    {m.status !== "done" ? (
                      <SubmitButton name="status" value="done" className={btnSmall} pendingText="Saving...">Mark done</SubmitButton>
                    ) : (
                      <SubmitButton name="status" value="seen" className={btnSmall} pendingText="Saving...">Reopen</SubmitButton>
                    )}
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
        <InboxKeys />
        <Pager page={page} pages={pages} href={pageHref} label={`${count ?? 0} messages`} />
        </>
      )}
    </div>
  );
}
