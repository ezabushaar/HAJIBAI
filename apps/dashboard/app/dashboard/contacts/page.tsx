import Link from "next/link";
import { addContact, mergeContacts } from "@/app/actions/contacts";
import { Avatar } from "@/components/avatar";
import { STAGES, stagePill } from "@/components/crm";
import { Notice } from "@/components/notice";
import { EmptyState, PageHeader } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, input, panel, pill, segment, segmentItem } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, ltr, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("contacts.title") };
}

type Row = {
  id: string;
  e164: string;
  name: string;
  call_count: number;
  last_call_at: string | null;
  stage?: string;
  company?: string;
  labels?: string[];
  follow_up_on?: string | null;
  ai_call_ok?: boolean;
  merged_into?: string | null;
};

// Everyone who called, as a simple CRM: stage, follow-ups due, labels, and a page per person.
export default async function Contacts({ searchParams }: { searchParams: Promise<{ q?: string; stage?: string; error?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const filter = sp.stage === "due" || (STAGES as readonly string[]).includes(sp.stage ?? "") ? (sp.stage as string) : "all";
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const today = new Date().toISOString().slice(0, 10);

  let query = supabase.from("callers").select("*").order("last_call_at", { ascending: false, nullsFirst: false }).limit(300);
  if (q) {
    const safe = q.replace(/[%,()]/g, "");
    query = query.or(`name.ilike.%${safe}%,e164.ilike.%${safe.replace(/\D/g, "") || safe}%`);
  }
  const { data } = await query;
  // Numbers merged into another contact are shown on that contact, not as their own row.
  const all = ((data ?? []) as Row[]).filter((p) => !p.merged_into);
  const mergeReady = (data ?? []).length > 0 && "merged_into" in (data ?? [])[0]!;
  const crmReady = all.length === 0 || "stage" in all[0]!;
  const dueCount = all.filter((p) => p.follow_up_on && p.follow_up_on <= today).length;
  const people =
    filter === "all" ? all : filter === "due" ? all.filter((p) => p.follow_up_on && p.follow_up_on <= today) : all.filter((p) => (p.stage ?? "new") === filter);
  // Possible duplicates (design v6): the same name on more than one number. Shown for the owner to
  // check; nothing is merged automatically.
  const byName = new Map<string, Row[]>();
  for (const p of all) {
    const k = (p.name ?? "").trim().toLowerCase();
    if (k.length >= 2) byName.set(k, [...(byName.get(k) ?? []), p]);
  }
  const dupes = [...byName.values()].filter((g) => g.length > 1).slice(0, 5);
  const short = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric" });
  const href = (stage: string) => `/dashboard/contacts?${new URLSearchParams({ ...(q ? { q } : {}), ...(stage !== "all" ? { stage } : {}) })}`;

  return (
    <section className="space-y-5">
      <PageHeader title={t("contacts.title")}>{t("crm.intro")}</PageHeader>
      {sp.error ? <Notice tone="bad">{t.maybe(`crm.error.${sp.error}` as MessageKey) ?? t("crm.error.failed")}</Notice> : null}
      {!crmReady ? <Notice>{t("crm.notReady")}</Notice> : null}
      {dupes.length ? (
        <section aria-labelledby="dupes-title" className="rounded-2xl bg-sand p-5">
          <h2 id="dupes-title" className="text-[15px] font-semibold text-ink">{t("dupes.title")}</h2>
          <p className="mt-1 text-sm text-sand-ink">{t("dupes.body")}</p>
          <ul className="mt-3 space-y-2">
            {dupes.map((g) => (
              <li key={g[0]!.e164} className="flex flex-wrap items-center gap-2 text-[15px] text-ink">
                <span className="font-medium" dir="auto">{g[0]!.name}</span>
                {g.map((p) => (
                  <Link key={p.e164} href={`/dashboard/contacts/${p.id}`} className="rounded-full bg-white px-3 py-1 text-sm hover:underline" dir="ltr">{formatPhone(p.e164)}</Link>
                ))}
                {canEdit && mergeReady ? (
                  <form action={mergeContacts} className="ms-auto">
                    {/* Keeps the number with the most calls; the others join it and can be split back out. */}
                    <input type="hidden" name="keep" value={[...g].sort((a, b) => b.call_count - a.call_count)[0]!.id} />
                    {[...g].sort((a, b) => b.call_count - a.call_count).slice(1).map((p) => <input key={p.id} type="hidden" name="dup" value={p.id} />)}
                    <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("dupes.merge")}</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex w-full max-w-md gap-2" role="search">
          {filter !== "all" ? <input type="hidden" name="stage" value={filter} /> : null}
          <label htmlFor="q" className="sr-only">{t("contacts.search")}</label>
          <input id="q" name="q" type="search" dir="auto" defaultValue={q} placeholder={t("contacts.searchPlaceholder")} className={input} />
        </form>
        {canEdit ? (
          <details className="relative">
            <summary className={`${btnSmall} cursor-pointer list-none`}>{t("crm.add")}</summary>
            <form action={addContact} className={`${panel} hj-pop absolute end-0 z-10 mt-2 w-72 space-y-2 p-4`}>
              <label htmlFor="new-name" className="block text-sm font-medium">{t("staff.name")}</label>
              <input id="new-name" name="name" dir="auto" maxLength={120} className={input} />
              <label htmlFor="new-phone" className="block text-sm font-medium">{t("crm.phone")}</label>
              <input id="new-phone" name="phone" type="tel" dir="ltr" required placeholder="(317) 555-0101" className={input} />
              <SubmitButton className={`${btnSmall} w-full`} pendingText={t("common.saving")}>{t("crm.addSave")}</SubmitButton>
            </form>
          </details>
        ) : null}
      </div>

      {crmReady && all.length ? (
        <nav aria-label={t("crm.filter")} className={`${segment} max-w-full overflow-x-auto`}>
          <Link href={href("all")} className={segmentItem(filter === "all")} aria-current={filter === "all" ? "page" : undefined}>{t("crm.all")}</Link>
          <Link href={href("due")} className={segmentItem(filter === "due")} aria-current={filter === "due" ? "page" : undefined}>
            {t("crm.due")}{dueCount ? ` (${dueCount})` : ""}
          </Link>
          {STAGES.map((s) => (
            <Link key={s} href={href(s)} className={segmentItem(filter === s)} aria-current={filter === s ? "page" : undefined}>{t(`crm.stage.${s}` as MessageKey)}</Link>
          ))}
        </nav>
      ) : null}

      {!people.length ? (
        <EmptyState title={q || filter !== "all" ? t("contacts.noMatch") : t("contacts.emptyTitle")}>
          {q || filter !== "all" ? t("contacts.tryAnother") : t("contacts.emptyBody")}
        </EmptyState>
      ) : (
        <ul className={`${panel} divide-y divide-neutral-100`}>
          {people.map((p) => {
            const due = p.follow_up_on && p.follow_up_on <= today;
            return (
              <li key={p.id}>
                <Link
                  href={`/dashboard/contacts/${p.id}`}
                  className="flex items-center gap-3 p-4 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600"
                >
                  <Avatar name={p.name} seed={p.e164} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-medium" dir="auto">{p.name || t("contacts.noName")}</span>
                      {p.stage && p.stage !== "new" ? <span className={stagePill[p.stage] ?? pill.idle}>{t(`crm.stage.${p.stage}` as MessageKey)}</span> : null}
                      {due ? <span className={pill.danger}>{t("crm.dueBadge")}</span> : null}
                    </span>
                    <span className="block font-mono text-sm tabular-nums text-neutral-600">
                      {ltr(formatPhone(p.e164))}
                      {p.company ? <span className="ms-2 font-sans" dir="auto">{p.company}</span> : null}
                    </span>
                    {p.labels?.length ? (
                      <span className="mt-1 flex flex-wrap gap-1">
                        {p.labels.slice(0, 4).map((l) => <span key={l} className={pill.idle} dir="auto">{l}</span>)}
                      </span>
                    ) : null}
                  </span>
                  <span className="hidden shrink-0 text-end text-xs text-slate sm:block">
                    {p.call_count === 1 ? t("contacts.callsOne") : t("contacts.callsMany", { n: p.call_count })}
                    {p.last_call_at ? <span className="block">{t("contacts.last", { date: short(p.last_call_at) })}</span> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
