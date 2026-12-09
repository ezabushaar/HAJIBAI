import type { Metadata } from "next";
import Link from "next/link";
import { setMessageStatus } from "@/app/actions/settings";
import { EmptyState, PageHeader } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, link, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Messages" };

const VIEWS = [
  ["open", "To do"],
  ["done", "Done"],
] as const;

export default async function Messages({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const view = (await searchParams).show === "done" ? "done" : "open";
  const { supabase } = await requireOrg();
  const base = supabase
    .from("messages")
    .select("id, caller_name, callback_phone, callback_email, body, urgency, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const { data } = await (view === "done" ? base.eq("status", "done") : base.neq("status", "done"));

  return (
    <div>
      <PageHeader title="Messages">
        Messages callers left with your receptionist. Call them back, then mark them done.{" "}
        <a href="/dashboard/export/messages" className={link}>Download as a spreadsheet (CSV)</a>
      </PageHeader>
      <nav aria-label="Show" className="mb-4 flex w-fit gap-1 rounded-md bg-neutral-100 p-1 text-sm">
        {VIEWS.map(([key, name]) => (
          <Link
            key={key}
            href={key === "open" ? "/dashboard/messages" : "/dashboard/messages?show=done"}
            aria-current={key === view ? "page" : undefined}
            className={`rounded px-3 py-1 focus-visible:outline-2 focus-visible:outline-teal-600 ${
              key === view ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-carbon"
            }`}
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
        <ul className={`${panel} divide-y divide-neutral-200`}>
          {data.map((m) => {
            const phone = m.callback_phone ? formatPhone(m.callback_phone) : null;
            return (
              <li key={m.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {m.status === "new" ? <span aria-hidden className="h-2 w-2 rounded-full bg-teal-500" /> : null}
                    <span className="font-medium" dir="auto">{m.caller_name || "Unknown caller"}</span>
                    {m.status === "new" ? <span className="sr-only">(new)</span> : null}
                    {m.urgency === "urgent" ? <span className={pill.danger}>Urgent</span> : null}
                  </div>
                  <time className="text-xs text-neutral-600" dateTime={m.created_at}>
                    {new Date(m.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </time>
                </div>
                <p className="mt-2 text-[15px]" dir="auto">{m.body}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-neutral-600">
                    Call back:{" "}
                    {m.callback_phone ? (
                      <a href={`tel:${m.callback_phone}`} className={`${link} font-mono text-[13px] tabular-nums`}>{phone}</a>
                    ) : m.callback_email ? (
                      <a href={`mailto:${m.callback_email}`} className={link}>{m.callback_email}</a>
                    ) : (
                      "no contact given"
                    )}
                  </p>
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
      )}
    </div>
  );
}
