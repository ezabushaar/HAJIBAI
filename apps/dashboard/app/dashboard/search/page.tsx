import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { callerName, ENDED, when, type CallSummary } from "@/components/call-detail";
import { EmptyState, PageHeader, Section } from "@/components/page";
import { input, panel } from "@/components/ui";
import { searchTerm } from "@/lib/core/lists";
import { formatPhone } from "@/lib/core/phone";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Search" };

const EACH = 10;

// One box for calls, messages and contacts. Each kind shows its ten newest matches.
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const raw = ((await searchParams).q ?? "").slice(0, 80);
  const q = searchTerm(raw);
  const digits = q.replace(/\D/g, "");
  const { supabase } = await requireOrg();
  const byNumber = (column: string) => (digits.length >= 3 ? `,${column}.ilike.%${digits}%` : "");
  const [calls, messages, people] = q
    ? await Promise.all([
        supabase
          .from("calls")
          .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary", { count: "exact" })
          .or(`summary.ilike.%${q}%${byNumber("caller_e164")}`)
          .order("started_at", { ascending: false })
          .limit(EACH),
        supabase
          .from("messages")
          .select("id, caller_name, callback_phone, body, created_at", { count: "exact" })
          .or(`body.ilike.%${q}%,caller_name.ilike.%${q}%${byNumber("callback_phone")}`)
          .order("created_at", { ascending: false })
          .limit(EACH),
        supabase
          .from("callers")
          .select("id, e164, name, notes", { count: "exact" })
          .or(`name.ilike.%${q}%,notes.ilike.%${q}%${byNumber("e164")}`)
          .order("last_call_at", { ascending: false, nullsFirst: false })
          .limit(EACH),
      ])
    : [null, null, null];
  const callRows = (calls?.data ?? []) as CallSummary[];
  const messageRows = messages?.data ?? [];
  const personRows = people?.data ?? [];
  const nothing = q && !callRows.length && !messageRows.length && !personRows.length;
  const more = (n: number | null | undefined) => (n && n > EACH ? `Showing the ${EACH} newest of ${n}.` : undefined);

  return (
    <div className="space-y-8">
      <PageHeader title="Search">Find a call, a message or a contact by name, number or words that were said.</PageHeader>
      <form role="search" className="flex max-w-xl gap-2">
        <label htmlFor="search-q" className="sr-only">Search</label>
        <input id="search-q" name="q" type="search" dir="auto" defaultValue={raw} autoFocus placeholder="Name, number or a word from the call" className={input} />
      </form>
      {!q ? (
        raw.trim() ? <p className="text-sm text-neutral-600">Type at least two letters or numbers.</p> : null
      ) : nothing ? (
        <EmptyState title="Nothing found">No call summary, message or contact matches. Try a shorter word or part of the number.</EmptyState>
      ) : (
        <>
          {personRows.length ? (
            <Section title="Contacts" intro={more(people?.count)}>
              <ul className={`${panel} divide-y divide-neutral-100`}>
                {personRows.map((p) => (
                  <li key={p.id}>
                    <Link href={`/dashboard/contacts/${p.id}`} className="flex items-center gap-3 p-4 hover:bg-neutral-50">
                      <Avatar name={p.name} seed={p.e164} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium" dir="auto">{p.name || "No name yet"}</span>
                        <span className="block font-mono text-sm tabular-nums text-neutral-600">{formatPhone(p.e164)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          {callRows.length ? (
            <Section title="Calls" intro={more(calls?.count)}>
              <ul className={`${panel} divide-y divide-neutral-100`}>
                {callRows.map((c) => (
                  <li key={c.id}>
                    <Link href={`/dashboard/calls?id=${c.id}`} className="block p-4 hover:bg-neutral-50">
                      <span className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-medium">{callerName(c)}</span>
                        <time dateTime={c.started_at} className="text-xs text-slate">{when(c.started_at)}</time>
                      </span>
                      <span className="mt-1 line-clamp-2 block text-sm text-neutral-600" dir="auto">{c.summary ?? ENDED[c.ended_reason ?? ""] ?? "No summary"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          {messageRows.length ? (
            <Section title="Messages" intro={more(messages?.count)}>
              <ul className={`${panel} divide-y divide-neutral-100`}>
                {messageRows.map((m) => (
                  <li key={m.id} className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-medium" dir="auto">{m.caller_name || (m.callback_phone ? formatPhone(m.callback_phone) : "Unknown caller")}</span>
                      <time dateTime={m.created_at} className="text-xs text-slate">{when(m.created_at)}</time>
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-neutral-600" dir="auto">{m.body}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm"><Link href="/dashboard/messages" className="underline underline-offset-2">Open messages</Link></p>
            </Section>
          ) : null}
        </>
      )}
    </div>
  );
}
