import Link from "next/link";
import { addContact, removeContact, setAskReason, setContactActive, setContactTransfer } from "@/app/actions/staff";
import { FormError } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { outcomeLabel, staffIntro } from "@/lib/core/transfer";
import { dateLocale, ltr, type Locale } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { config } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("staff.title") };
}

type Contact = { id: string; display_name: string; role_label: string; phone_e164: string | null; approved: boolean; active: boolean; handles?: string | null; is_default?: boolean | null };
type Rule = { contact_ids: string[]; hours_label: string | null };
type Attempt = { id: string; contact_id: string | null; status: string; created_at: string };

const when = (iso: string, locale: Locale) =>
  new Date(iso).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default async function Staff({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const transferLive = config().transferLive;
  const [items, waiting, contacts, rules, hours, attempts, cfg] = await Promise.all([
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", true),
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", false),
    supabase.from("contacts").select("id, display_name, role_label, phone_e164, approved, active, handles, is_default").order("display_name"),
    supabase.from("routing_rules").select("contact_ids, hours_label").eq("intent", "general"),
    supabase.from("hours_windows").select("label"),
    supabase.from("transfer_attempts").select("id, contact_id, status, created_at").order("created_at", { ascending: false }).limit(10),
    supabase.from("receptionist_configs").select("ask_reason_first").maybeSingle(),
  ]);
  // Before the migration the column is missing: treat it as on, the default.
  const askFirst = (cfg.data as { ask_reason_first?: boolean } | null)?.ask_reason_first !== false;
  const people = (contacts.data ?? []) as Contact[];
  const names = new Map(people.map((c) => [c.id, c.display_name]));
  // The schedule each person receives transfers in, from the rule the voice agent reads.
  const schedule = new Map<string, string | null>();
  for (const r of (rules.data ?? []) as Rule[]) {
    if (r.contact_ids.length === 1 && r.contact_ids[0]) schedule.set(r.contact_ids[0], r.hours_label);
  }
  const schedules = [...new Set((hours.data ?? []).map((h) => String(h.label)))];
  const recent = (attempts.data ?? []) as Attempt[];

  return (
    <div className="space-y-10">
      <Section id="people" title={t("staff.reaching")} intro={locale === "en" ? staffIntro(transferLive) : t(transferLive ? "staff.introOn" : "staff.introOff")}>
        {sp.error ? (
          <div className="mb-4">
            <FormError code={sp.error} locale={locale} />
          </div>
        ) : null}

        <div className={`${panel} mb-4 flex flex-wrap items-center justify-between gap-3 p-4 text-sm`}>
          <div className="min-w-0 max-w-xl">
            <div className="font-medium">{t("staff.askTitle")}</div>
            <p className="mt-0.5 text-neutral-600">{askFirst ? t("staff.askOn") : t("staff.askOff")}</p>
          </div>
          {canEdit ? (
            <form action={setAskReason}>
              <input type="hidden" name="ask" value={askFirst ? "0" : "1"} />
              <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{askFirst ? t("staff.askDisable") : t("staff.askEnable")}</SubmitButton>
            </form>
          ) : null}
        </div>

        {people.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {people.map((c) => {
              const receives = c.approved && schedule.has(c.id);
              const hoursLabel = schedule.get(c.id) ?? "";
              return (
                <li key={c.id} className="space-y-3 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="font-medium" dir="auto">{c.display_name}</span>
                      {c.role_label ? <span className="text-neutral-600" dir="auto"> ({c.role_label})</span> : null}
                      {c.phone_e164 ? <span className="ms-2 font-mono text-[13px] text-neutral-600 tabular-nums">{ltr(formatPhone(c.phone_e164))}</span> : null}
                    </span>
                    <span className="flex flex-wrap gap-2">
                      {receives ? (
                        <span className={pill.success}>{hoursLabel ? t("staff.allowedDuring", { hours: hoursLabel }) : t("staff.allowedAny")}</span>
                      ) : (
                        <span className={pill.idle}>{t("staff.notAllowed")}</span>
                      )}
                      {c.is_default ? <span className={pill.live}>{t("staff.defaultPill")}</span> : null}
                      {!c.active ? <span className={pill.warning}>{t("staff.offForNow")}</span> : null}
                    </span>
                  </div>
                  {c.handles && !canEdit ? (
                    <p className="text-neutral-700">
                      <span className="text-neutral-500">{t("staff.handles")}:</span> <bdi dir="auto">{c.handles}</bdi>
                    </p>
                  ) : null}
                  {canEdit ? (
                    <div className="flex flex-wrap items-end gap-3">
                      <form action={setContactTransfer} className="flex flex-wrap items-end gap-3">
                        <input type="hidden" name="id" value={c.id} />
                        <div className="basis-full">
                          <label htmlFor={`handles-${c.id}`} className={label}>{t("staff.handles")}</label>
                          <input
                            id={`handles-${c.id}`}
                            name="handles"
                            dir="auto"
                            maxLength={200}
                            defaultValue={c.handles ?? ""}
                            placeholder={t("staff.handlesPlaceholder")}
                            className={`${input} mt-1 w-full`}
                          />
                        </div>
                        <label className="flex items-center gap-2 pb-2">
                          <input type="checkbox" name="allowed" defaultChecked={receives} disabled={!c.phone_e164} />
                          {t("staff.mayReceive")}
                        </label>
                        <div>
                          <label htmlFor={`hours-${c.id}`} className={label}>{t("staff.when")}</label>
                          <select id={`hours-${c.id}`} name="hours_label" defaultValue={hoursLabel} className={`${input} mt-1`}>
                            <option value="">{t("staff.anyTime")}</option>
                            {schedules.map((s) => (
                              <option key={s} value={s}>{t("staff.during", { hours: s })}</option>
                            ))}
                          </select>
                        </div>
                        <label className="flex items-center gap-2 pb-2">
                          <input type="checkbox" name="is_default" defaultChecked={!!c.is_default} />
                          {t("staff.default")}
                        </label>
                        <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
                      </form>
                      <form action={setContactActive}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="active" value={c.active ? "0" : "1"} />
                        <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{c.active ? t("staff.turnOff") : t("staff.turnOn")}</SubmitButton>
                      </form>
                      <form action={removeContact}>
                        <input type="hidden" name="id" value={c.id} />
                        <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                      </form>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("staff.noOne")}</p>
        )}

        {canEdit ? (
          <form action={addContact} className={`${panel} mt-4 flex flex-wrap items-end gap-3 p-4`}>
            <div>
              <label htmlFor="contact-name" className={label}>{t("staff.name")}</label>
              <input id="contact-name" name="name" dir="auto" required maxLength={80} placeholder={t("staff.namePlaceholder")} className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="contact-role" className={label}>{t("staff.role")}</label>
              <input id="contact-role" name="role" dir="auto" maxLength={80} placeholder={t("staff.rolePlaceholder")} className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="contact-phone" className={label}>{t("callSettings.phone")}</label>
              <input id="contact-phone" name="phone" type="tel" dir="ltr" required placeholder="(317) 555-0101" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.adding")}>{t("staff.addPerson")}</SubmitButton>
            <p className="basis-full text-xs text-neutral-600">
              {t("staff.help")}
            </p>
          </form>
        ) : null}

        {recent.length ? (
          <div className="mt-6">
            <h3 className="text-sm font-semibold">{t("staff.recent")}</h3>
            <ul className={`${panel} mt-2 divide-y divide-neutral-200 text-sm`}>
              {recent.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-2 px-4 py-2">
                  <span dir="auto">{(a.contact_id && names.get(a.contact_id)) || t("staff.removed")}</span>
                  <span className="text-neutral-600">
                    {t.maybe(`transfer.${a.status}`) ?? outcomeLabel(a.status)}, {when(a.created_at, locale)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <Link href="/dashboard/messages" className={`${btnQuiet} mt-4`}>{t("staff.openMessages")}</Link>
      </Section>

      <Section id="knowledge" title={t("nav.knowledge")} intro={t("staff.knowledgeIntro")}>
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
