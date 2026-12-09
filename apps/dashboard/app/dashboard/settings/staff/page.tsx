import Link from "next/link";
import { Section } from "@/components/page";
import { btnQuiet, panel } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("staff.title") };
}

export default async function Staff() {
  const { supabase } = await requireOrg();
  const { t } = await getT();
  const [items, waiting, contacts] = await Promise.all([
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", true),
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", false),
    supabase.from("contacts").select("id, display_name, role_label"),
  ]);
  return (
    <div className="space-y-10">
      <Section
        id="staff"
        title={t("staff.reaching")}
        intro={t("staff.reachingIntro")}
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
        <Link href="/dashboard/messages" className={`${btnQuiet} ${contacts.data?.length ? "mt-4" : ""}`}>{t("staff.openMessages")}</Link>
      </Section>

      <Section id="knowledge" title={t("knowledge.title")} intro={t("staff.knowledgeIntro")}>
        <div className={`${panel} flex flex-wrap items-center justify-between gap-4 p-4`}>
          <dl className="flex gap-8">
            <div>
              <dt className="text-xs text-slate">{t("knowledge.approved")}</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{items.count ?? 0}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate">{t("knowledge.waiting")}</dt>
              <dd className="font-mono text-2xl font-medium tabular-nums">{waiting.count ?? 0}</dd>
            </div>
          </dl>
          <Link href="/dashboard/knowledge" className={btnQuiet}>{t("staff.openKnowledge")}</Link>
        </div>
      </Section>
    </div>
  );
}
