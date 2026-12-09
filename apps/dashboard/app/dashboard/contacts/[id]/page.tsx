import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { removeCaller, saveCaller } from "@/app/actions/contacts";
import { Avatar } from "@/components/avatar";
import { ENDED, lengthOf, TagChips, when, type CallSummary } from "@/components/call-detail";
import { EmptyState, Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, label, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contact" };

const ID = /^[0-9a-f-]{36}$/i;

// One caller: who they are, what the team noted, and every call and message from their number.
export default async function Contact({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ID.test(id)) notFound();
  const { supabase, org } = await requireOrg();
  const { data: person } = await supabase
    .from("callers")
    .select("id, e164, name, notes, tags, call_count, last_call_at, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!person) notFound();
  const canEdit = canManage(org.role);
  const [calls, messages] = await Promise.all([
    supabase
      .from("calls")
      .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags")
      .eq("caller_e164", person.e164)
      .order("started_at", { ascending: false })
      .limit(50),
    supabase
      .from("messages")
      .select("id, body, urgency, status, created_at")
      .eq("callback_phone", person.e164)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const callList = (calls.data ?? []) as CallSummary[];
  const messageList = messages.data ?? [];
  const tags = (person.tags ?? []) as string[];

  return (
    <div className="space-y-8">
      <Link href="/dashboard/contacts" className={btnSmall}>All contacts</Link>
      <header className="flex flex-wrap items-start gap-4">
        <Avatar name={person.name} seed={person.e164} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.025em]" dir="auto">{person.name || "No name yet"}</h1>
          <div className="font-mono text-sm tabular-nums text-neutral-600">{formatPhone(person.e164)}</div>
          <p className="mt-1 text-sm text-neutral-600">
            {person.call_count} {person.call_count === 1 ? "call" : "calls"}
            {person.last_call_at ? `, last on ${when(person.last_call_at)}` : ""}. First seen {when(person.created_at)}.
          </p>
          {tags.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {tags.map((t) => <Link key={t} href={`/dashboard/contacts?tag=${encodeURIComponent(t)}`} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700 hover:bg-neutral-200">{t}</Link>)}
            </div>
          ) : null}
        </div>
        <a href={`tel:${person.e164}`} className={btn}>Call</a>
      </header>

      {canEdit ? (
        <Section id="details" title="Name, notes and tags" intro="Only your team sees these. The receptionist greets returning callers by the name saved here.">
          <form action={saveCaller} className={`${panel} grid gap-4 p-5`}>
            <input type="hidden" name="id" value={person.id} />
            <div>
              <label htmlFor="c-name" className={label}>Name</label>
              <input id="c-name" name="name" dir="auto" maxLength={120} defaultValue={person.name} className={input} />
            </div>
            <div>
              <label htmlFor="c-notes" className={label}>Notes</label>
              <textarea id="c-notes" name="notes" dir="auto" rows={3} maxLength={1000} defaultValue={person.notes} className={input} />
            </div>
            <div>
              <label htmlFor="c-tags" className={label}>Tags</label>
              <input id="c-tags" name="tags" dir="auto" maxLength={330} defaultValue={tags.join(", ")} placeholder="vip, wholesale" className={input} />
              <p className="mt-1 text-xs text-neutral-600">Separate with commas. Up to 10 tags of up to 30 characters.</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SubmitButton className={btn} pendingText="Saving...">Save</SubmitButton>
            </div>
          </form>
          <form action={removeCaller} className="mt-3">
            <input type="hidden" name="id" value={person.id} />
            <input type="hidden" name="back" value="list" />
            <button className="text-xs text-danger-text underline-offset-2 hover:underline">Remove contact</button>
          </form>
        </Section>
      ) : person.notes ? (
        <Section title="Notes">
          <p className={`${panel} p-4 text-sm`} dir="auto">{person.notes}</p>
        </Section>
      ) : null}

      <Section id="calls" title="Calls" intro={callList.length >= 50 ? "The 50 most recent calls from this number." : undefined}>
        {callList.length ? (
          <ul className={`${panel} divide-y divide-neutral-100`}>
            {callList.map((c) => (
              <li key={c.id}>
                <Link href={`/dashboard/calls?id=${c.id}`} className="block p-4 hover:bg-neutral-50">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <time dateTime={c.started_at} className="text-sm font-medium">{when(c.started_at)}</time>
                    <span className="font-mono text-xs tabular-nums text-slate">{lengthOf(c.duration_seconds)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-neutral-600" dir="auto">{c.summary ?? ENDED[c.ended_reason ?? ""] ?? "No summary"}</p>
                  <div className="mt-1.5"><TagChips tags={c.tags} /></div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No calls saved">Calls from this number appear here once the receptionist answers them.</EmptyState>
        )}
      </Section>

      <Section id="messages" title="Messages">
        {messageList.length ? (
          <ul className="space-y-3">
            {messageList.map((m) => (
              <li key={m.id} className={`${panel} p-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {m.status === "new" ? <span className={pill.live}>New</span> : m.status === "done" ? <span className={pill.idle}>Done</span> : <span className={pill.idle}>Seen</span>}
                    {m.urgency === "urgent" ? <span className={pill.danger}>Urgent</span> : null}
                  </div>
                  <time dateTime={m.created_at} className="text-xs text-neutral-600">{when(m.created_at)}</time>
                </div>
                <p className="mt-2 text-[15px] leading-relaxed" dir="auto">{m.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No messages" action={{ href: "/dashboard/messages", label: "Open messages" }}>This caller has not left a message with this number to call back.</EmptyState>
        )}
      </Section>
    </div>
  );
}
