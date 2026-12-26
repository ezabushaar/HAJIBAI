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
  const [contacts, rules, hours, attempts, cfg] = await Promise.all([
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
          <ul className="space-y-3">
            {people.map((c) => {
              const receives = c.approved && schedule.has(c.id);
              const hoursLabel = schedule.get(c.id) ?? "";
              const role = c.role_label && c.role_label.trim().toLowerCase() !== c.display_name.trim().toLowerCase() ? c.role_label : null;
              return (
                <li key={c.id} className={`${panel} p-4 sm:p-5`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="text-[17px] font-semibold" dir="auto">
                        {c.display_name}
                        {role ? <span className="font-normal text-neutral-600" dir="auto"> · {role}</span> : null}
                      </div>
                      {c.phone_e164 ? <div className="text-sm text-neutral-600 tabular-nums">{ltr(formatPhone(c.phone_e164))}</div> : null}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {!c.active ? (
                          <span className={pill.warning}>{t("staff.offForNow")}</span>
                        ) : receives ? (
                          <span className={pill.success}>{hoursLabel ? t("staff.allowedDuring", { hours: hoursLabel }) : t("staff.allowedAny")}</span>
                        ) : (
                          <span className={pill.idle}>{t("staff.notAllowed")}</span>
                        )}
                        {c.is_default ? <span className={pill.live}>{t("staff.defaultPill")}</span> : null}
                      </div>
                      {c.handles ? (
                        <p className="pt-1 text-sm text-neutral-700">
                          <span className="text-neutral-500">{t("staff.handles")}:</span> <bdi dir="auto">{c.handles}</bdi>
                        </p>
                      ) : null}
                    </div>
                  </div>
                  {canEdit ? (
                    <details className="group mt-3">
                      <summary className={`${btnSmall} w-fit cursor-pointer list-none group-open:hidden`}>{t("common.edit")}</summary>
                      <div className="mt-2 space-y-4 border-t border-neutral-200 pt-4">
                        <form action={setContactTransfer} className="max-w-xl space-y-4">
                          <input type="hidden" name="id" value={c.id} />
                          <div>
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
                          <div>
                            <label htmlFor={`hours-${c.id}`} className={label}>{t("staff.when")}</label>
                            <select id={`hours-${c.id}`} name="hours_label" defaultValue={hoursLabel} className={`${input} mt-1 w-full sm:w-72`}>
                              <option value="">{t("staff.anyTime")}</option>
                              {schedules.map((s) => (
                                <option key={s} value={s}>{t("staff.during", { hours: s })}</option>
                              ))}
                            </select>
                          </div>
                          <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" name="allowed" defaultChecked={receives} disabled={!c.phone_e164} />
                            {t("staff.mayReceive")}
                          </label>
                          <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" name="is_default" defaultChecked={!!c.is_default} />
                            {t("staff.default")}
                          </label>
                          <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
                        </form>
                        <div className="flex flex-wrap gap-2 border-t border-neutral-200 pt-4">
                          <form action={setContactActive}>
                            <input type="hidden" name="id" value={c.id} />
                            <input type="hidden" name="active" value={c.active ? "0" : "1"} />
                            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{c.active ? t("staff.turnOff") : t("staff.turnOn")}</SubmitButton>
                          </form>
                          <form action={removeContact}>
                            <input type="hidden" name="id" value={c.id} />
                            <SubmitButton className={`${btnQuiet} text-red-700`} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                          </form>
                        </div>
                      </div>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("staff.noOne")}</p>
        )}

        {canEdit ? (
          <details className="mt-4" open={!people.length}>
            <summary className={`${btnSmall} w-fit cursor-pointer list-none`}>+ {t("staff.addPerson")}</summary>
            <form action={addContact} className={`${panel} mt-3 max-w-xl space-y-4 p-4 sm:p-5`}>
              <div>
                <label htmlFor="contact-name" className={label}>{t("staff.name")}</label>
                <input id="contact-name" name="name" dir="auto" required maxLength={80} placeholder={t("staff.namePlaceholder")} className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="contact-role" className={label}>{t("staff.role")}</label>
                <input id="contact-role" name="role" dir="auto" maxLength={80} placeholder={t("staff.rolePlaceholder")} className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="contact-phone" className={label}>{t("callSettings.phone")}</label>
                <input id="contact-phone" name="phone" type="tel" dir="ltr" required placeholder="(317) 555-0101" className={`${input} mt-1 w-full`} />
              </div>
              <SubmitButton className={btnSmall} pendingText={t("common.adding")}>{t("staff.addPerson")}</SubmitButton>
              <p className="text-xs text-neutral-600">{t("staff.help")}</p>
            </form>
          </details>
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

      </Section>

    </div>
  );
}
