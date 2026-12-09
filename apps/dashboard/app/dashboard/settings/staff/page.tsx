import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/page";
import { btnQuiet, panel } from "@/components/ui";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Staff and knowledge" };

export default async function Staff() {
  const { supabase } = await requireOrg();
  const [items, waiting, contacts] = await Promise.all([
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", true),
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", false),
    supabase.from("contacts").select("id, display_name, role_label"),
  ]);
  return (
    <div className="space-y-10">
      <Section
        id="staff"
        title="Reaching your staff"
        intro="Live transfer to a person is not available yet. The receptionist takes a message with a callback number, and you find it under Messages."
      >
        {contacts.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {contacts.data.map((c) => (
              <li key={c.id} className="px-4 py-3">
                <span className="font-medium" dir="auto">{c.display_name}</span>
                {c.role_label ? <span className="text-neutral-600" dir="auto"> ({c.role_label})</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/dashboard/messages" className={`${btnQuiet} ${contacts.data?.length ? "mt-4" : ""}`}>Open Messages</Link>
      </Section>

      <Section id="knowledge" title="Knowledge" intro="Answers, your website and notes live on their own page. The receptionist only uses what you approved.">
        <div className={`${panel} flex flex-wrap items-center justify-between gap-4 p-4`}>
          <dl className="flex gap-8">
            <div>
              <dt className="text-xs text-slate">Approved</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{items.count ?? 0}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate">Waiting for you</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{waiting.count ?? 0}</dd>
            </div>
          </dl>
          <Link href="/dashboard/knowledge" className={btnQuiet}>Open Knowledge</Link>
        </div>
      </Section>
    </div>
  );
}
