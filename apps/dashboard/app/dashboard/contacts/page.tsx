import Link from "next/link";
import { removeCaller, saveCaller, setAiConsent } from "@/app/actions/contacts";
import { AiCallButton } from "@/components/ai-call";
import { Avatar } from "@/components/avatar";
import { EmptyState, PageHeader } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, input, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("contacts.title") };
}

// People who called. The receptionist remembers names and greets returning callers by name.
export default async function Contacts({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const shortDate = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric" });
  const canEdit = canManage(org.role);
  let query = supabase.from("callers").select("id, e164, name, notes, call_count, last_call_at, ai_call_ok, ai_call_ok_at").order("last_call_at", { ascending: false }).limit(300);
  if (q) {
    const safe = q.replace(/[%,()]/g, "");
    query = query.or(`name.ilike.%${safe}%,e164.ilike.%${safe.replace(/\D/g, "") || safe}%`);
  }
  const { data } = await query;
  const people = data ?? [];
  return (
    <section className="space-y-5">
      <PageHeader title={t("contacts.title")}>{t("contacts.intro")}</PageHeader>
      <form className="flex max-w-md gap-2" role="search">
        <label htmlFor="q" className="sr-only">{t("contacts.search")}</label>
        <input id="q" name="q" type="search" dir="auto" defaultValue={q} placeholder={t("contacts.searchPlaceholder")} className={input} />
      </form>
      {!people.length ? (
        <EmptyState title={q ? t("contacts.noMatch") : t("contacts.emptyTitle")}>
          {q ? t("contacts.tryAnother") : t("contacts.emptyBody")}
        </EmptyState>
      ) : (
        <ul className={`${panel} divide-y divide-neutral-100`}>
          {people.map((p) => (
            <li key={p.id} className="p-4">
              <div className="flex items-center gap-3">
                <Avatar name={p.name} seed={p.e164} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium" dir="auto">{p.name || t("contacts.noName")}</div>
                  <div className="font-mono text-sm tabular-nums text-neutral-600">{ltr(formatPhone(p.e164))}</div>
                </div>
                <div className="hidden text-end text-xs text-slate sm:block">
                  {p.call_count === 1 ? t("contacts.callsOne") : t("contacts.callsMany", { n: p.call_count })}
                  {p.last_call_at ? (
                    <div>{t("contacts.last", { date: new Date(p.last_call_at).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric" }) })}</div>
                  ) : null}
                </div>
                <Link href={`/dashboard/dialer?to=${encodeURIComponent(p.e164)}`} className={btnSmall}>{t("contacts.call")}</Link>
              </div>
              <div className="mt-2 flex flex-wrap items-start gap-2 ps-[3.25rem]">
                {p.ai_call_ok ? (
                  <span className={pill.live} title={p.ai_call_ok_at ? shortDate(p.ai_call_ok_at) : undefined}>{t("contacts.aiOk")}</span>
                ) : null}
                {/^\+[1-9]\d{6,14}$/.test(p.e164) ? <AiCallButton to={p.e164} locale={locale} /> : null}
              </div>
              {canEdit ? (
                <details className="mt-2 ps-[3.25rem]">
                  <summary className="cursor-pointer text-sm text-neutral-600">{t("contacts.edit")}</summary>
                  <form action={saveCaller} className="mt-2 grid gap-2 sm:grid-cols-[14rem_1fr_auto]">
                    <input type="hidden" name="id" value={p.id} />
                    <label className="sr-only" htmlFor={`n-${p.id}`}>{t("staff.name")}</label>
                    <input id={`n-${p.id}`} name="name" dir="auto" maxLength={120} defaultValue={p.name} placeholder={t("staff.name")} className={input} />
                    <label className="sr-only" htmlFor={`t-${p.id}`}>{t("contacts.notes")}</label>
                    <input id={`t-${p.id}`} name="notes" dir="auto" maxLength={1000} defaultValue={p.notes} placeholder={t("contacts.notesPlaceholder")} className={input} />
                    <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
                  </form>
                  <form action={setAiConsent} className="mt-3">
                    <input type="hidden" name="e164" value={p.e164} />
                    <input type="hidden" name="ok" value={p.ai_call_ok ? "0" : "1"} />
                    <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{p.ai_call_ok ? t("contacts.aiOkOff") : t("contacts.aiOkOn")}</SubmitButton>
                    <p className="mt-1 text-xs text-neutral-600">{t("contacts.aiOkHelp")}</p>
                  </form>
                  <form action={removeCaller} className="mt-2">
                    <input type="hidden" name="id" value={p.id} />
                    <button className="text-xs text-danger-text underline-offset-2 hover:underline">{t("contacts.remove")}</button>
                  </form>
                </details>
              ) : p.notes ? (
                <p className="mt-1 text-sm text-neutral-600" dir="auto">{p.notes}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
