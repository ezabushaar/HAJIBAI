import type { Metadata } from "next";
import Link from "next/link";
import { removeCaller, saveCaller } from "@/app/actions/contacts";
import { Avatar } from "@/components/avatar";
import { EmptyState, PageHeader } from "@/components/page";
import { Pager } from "@/components/pager";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, input, panel } from "@/components/ui";
import { pageCount, pageRange, parsePage, searchTerm } from "@/lib/core/lists";
import { formatPhone } from "@/lib/core/phone";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contacts" };

// People who called. The receptionist remembers names and greets returning callers by name.
export default async function Contacts({ searchParams }: { searchParams: Promise<{ q?: string; tag?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = searchTerm(sp.q);
  const tag = searchTerm(sp.tag).toLowerCase().slice(0, 30);
  const page = parsePage(sp.page);
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  let query = supabase
    .from("callers")
    .select("id, e164, name, notes, tags, call_count, last_call_at", { count: "exact" })
    .order("last_call_at", { ascending: false, nullsFirst: false });
  if (q) {
    const digits = q.replace(/\D/g, "");
    query = query.or(digits.length >= 3 ? `name.ilike.%${q}%,e164.ilike.%${digits}%` : `name.ilike.%${q}%`);
  }
  if (tag) query = query.contains("tags", [tag]);
  const { data, count } = await query.range(...pageRange(page));
  const people = (data ?? []) as { id: string; e164: string; name: string; notes: string; tags: string[] | null; call_count: number; last_call_at: string | null }[];
  const pageHref = (n: number) => {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (tag) qs.set("tag", tag);
    if (n > 1) qs.set("page", String(n));
    const s = qs.toString();
    return s ? `/dashboard/contacts?${s}` : "/dashboard/contacts";
  };
  return (
    <section className="space-y-5">
      <PageHeader title="Contacts">
        Everyone who called. When a caller leaves their name, the receptionist remembers it and greets them by name next time.
      </PageHeader>
      <form className="flex max-w-md gap-2" role="search">
        <label htmlFor="q" className="sr-only">Search contacts</label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Search by name or number" className={input} />
        {tag ? <input type="hidden" name="tag" value={tag} /> : null}
      </form>
      {tag ? (
        <p className="text-sm text-neutral-600">
          Showing contacts tagged <span className="font-medium text-carbon">{tag}</span>. <Link href="/dashboard/contacts" className="underline underline-offset-2">Show everyone</Link>
        </p>
      ) : null}
      {!people.length ? (
        <EmptyState title={q || tag ? "No contacts match" : "No contacts yet"} action={q || tag ? { href: "/dashboard/contacts", label: "Show everyone" } : { href: "/dashboard/number", label: "Check your phone number" }}>
          {q || tag ? "Try a different name, number or tag." : "People appear here after they call your receptionist."}
        </EmptyState>
      ) : (
        <ul className={`${panel} divide-y divide-neutral-100`}>
          {people.map((p) => (
            <li key={p.id} className="p-4">
              <div className="flex items-center gap-3">
                <Avatar name={p.name} seed={p.e164} />
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/contacts/${p.id}`} className="block truncate font-medium underline-offset-2 hover:underline" dir="auto">{p.name || "No name yet"}</Link>
                  <div className="font-mono text-sm tabular-nums text-neutral-600">{formatPhone(p.e164)}</div>
                  {p.tags?.length ? (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {p.tags.map((t) => <Link key={t} href={`/dashboard/contacts?tag=${encodeURIComponent(t)}`} className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700 hover:bg-neutral-200">{t}</Link>)}
                    </div>
                  ) : null}
                </div>
                <div className="hidden text-end text-xs text-slate sm:block">
                  {p.call_count} {p.call_count === 1 ? "call" : "calls"}
                  {p.last_call_at ? <div>last {new Date(p.last_call_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</div> : null}
                </div>
                <Link href={`tel:${p.e164}`} className={btnSmall}>Call</Link>
              </div>
              {canEdit ? (
                <details className="mt-2 ps-[3.25rem]">
                  <summary className="cursor-pointer text-sm text-neutral-600">Edit</summary>
                  <form action={saveCaller} className="mt-2 grid gap-2 sm:grid-cols-[12rem_1fr_12rem_auto]">
                    <input type="hidden" name="id" value={p.id} />
                    <label className="sr-only" htmlFor={`n-${p.id}`}>Name</label>
                    <input id={`n-${p.id}`} name="name" dir="auto" maxLength={120} defaultValue={p.name} placeholder="Name" className={input} />
                    <label className="sr-only" htmlFor={`t-${p.id}`}>Notes</label>
                    <input id={`t-${p.id}`} name="notes" dir="auto" maxLength={1000} defaultValue={p.notes} placeholder="Notes for your team" className={input} />
                    <label className="sr-only" htmlFor={`g-${p.id}`}>Tags, separated by commas</label>
                    <input id={`g-${p.id}`} name="tags" dir="auto" maxLength={330} defaultValue={(p.tags ?? []).join(", ")} placeholder="Tags, with commas" className={input} />
                    <SubmitButton className={btnSmall} pendingText="Saving...">Save</SubmitButton>
                  </form>
                  <form action={removeCaller} className="mt-2">
                    <input type="hidden" name="id" value={p.id} />
                    <button className="text-xs text-danger-text underline-offset-2 hover:underline">Remove contact</button>
                  </form>
                </details>
              ) : p.notes ? (
                <p className="mt-1 text-sm text-neutral-600" dir="auto">{p.notes}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pageCount(count)} href={pageHref} label={`${count ?? 0} contacts`} />
    </section>
  );
}
