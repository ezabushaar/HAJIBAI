import { addClosure, addHolidays, addHours, removeClosure, removeHours, setTimezone } from "@/app/actions/settings";
import { upcomingHolidays } from "@/lib/core/holidays";
import { FormError, SavedNote } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { TimezoneSelect } from "@/components/timezone-select";
import { rich } from "@/lib/i18n/rich";
import { btnQuiet, btnSmall, input, label, link, panel } from "@/components/ui";
import { dateLocale, type Locale } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("hours.title") };
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY_KEYS = ["day.0", "day.1", "day.2", "day.3", "day.4", "day.5", "day.6"] as const;
const hhmm = (value: unknown) => String(value).slice(0, 5);
// Dates are stored as plain calendar days, so they are shown without shifting through a time zone.
const longDate = (day: string, locale: Locale) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(dateLocale(locale), { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

type Window = { id: string; label: string; weekday: number; opens: string; closes: string };

export default async function Hours({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  // Yesterday in UTC is still "today" somewhere, so nothing current is hidden by the cut-off.
  const since = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const [cfg, hours, closures] = await Promise.all([
    supabase.from("receptionist_configs").select("timezone").maybeSingle(),
    supabase.from("hours_windows").select("id, label, weekday, opens, closes").order("weekday").order("opens"),
    supabase.from("schedule_exceptions").select("id, label, on_date, closed, opens, closes, note, greeting").gte("on_date", since).order("on_date"),
  ]);
  const windows = (hours.data ?? []) as Window[];
  const schedules = [...new Set(windows.map((h) => String(h.label)))];
  const zones = Intl.supportedValuesOf("timeZone");
  const holidays = upcomingHolidays(new Date().toISOString().slice(0, 10)).slice(0, 24);
  const closedDays = new Set((closures.data ?? []).filter((c) => c.closed && !c.label).map((c) => String(c.on_date)));

  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      <Section
        id="week"
        title={t("hours.title")}
        intro={rich(t("hours.intro"), {
          zone: <span className="font-mono text-[13px] text-carbon" dir="ltr">{cfg.data?.timezone ?? t("hours.noZone")}</span>,
        })}
      >
        {canEdit && cfg.data ? (
          <details className="mb-4 text-sm">
            <summary className={`${link} w-fit cursor-pointer`}>{t("hours.changeZone")}</summary>
            <form action={setTimezone} className="mt-3 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="timezone" className={label}>{t("hours.zone")}</label>
                <TimezoneSelect zones={zones} initial={cfg.data.timezone} className={`${input} mt-1`} />
              </div>
              <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("hours.saveZone")}</SubmitButton>
            </form>
          </details>
        ) : null}

        <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
          {DAYS.map((english, weekday) => {
            const today = windows.filter((w) => w.weekday === weekday);
            const day = t(DAY_KEYS[weekday]);
            return (
              <li key={english} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3">
                <span className="w-28 shrink-0 pt-1 font-medium">{day}</span>
                {today.length ? (
                  <ul className="flex flex-1 flex-wrap gap-2">
                    {today.map((w) => (
                      <li key={w.id} className="inline-flex items-center gap-2 rounded-md border border-neutral-200 bg-neutral-50 py-1 ps-2.5 pe-1">
                        <span className="font-mono text-[13px] tabular-nums">{t("hours.range", { opens: hhmm(w.opens), closes: hhmm(w.closes) })}</span>
                        {schedules.length > 1 || w.label !== "Office" ? <span className="text-xs text-slate" dir="auto">{w.label}</span> : null}
                        {canEdit ? (
                          <form action={removeHours}>
                            <input type="hidden" name="id" value={w.id} />
                            <button
                              aria-label={t("hours.removeRange", { day, opens: hhmm(w.opens), closes: hhmm(w.closes) })}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-neutral-500 hover:bg-neutral-200 hover:text-carbon focus-visible:outline-2 focus-visible:outline-teal-600"
                            >
                              <span aria-hidden>×</span>
                            </button>
                          </form>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="flex-1 pt-1 text-neutral-500">{t("hours.closed")}</span>
                )}
              </li>
            );
          })}
        </ul>

        {canEdit ? (
          <form action={addHours} className="mt-4 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="weekday" className={label}>{t("hours.day")}</label>
              <select id="weekday" name="weekday" className={`${input} mt-1`}>
                {DAYS.map((d, i) => <option key={d} value={i}>{t(DAY_KEYS[i])}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="opens" className={label}>{t("hours.opens")}</label>
              <input id="opens" name="opens" type="time" defaultValue="09:00" required className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="closes" className={label}>{t("hours.closes")}</label>
              <input id="closes" name="closes" type="time" defaultValue="17:00" required className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="hours-label" className={label}>{t("hours.whatIsOpen")}</label>
              <input id="hours-label" name="label" dir="auto" placeholder={t("hours.whatIsOpenPlaceholder")} maxLength={40} className={`${input} mt-1 w-40`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.adding")}>{t("hours.add")}</SubmitButton>
          </form>
        ) : null}
      </Section>

      <Section id="closures" title={t("hours.closuresTitle")} intro={t("hours.closuresIntro")}>
        {closures.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {closures.data.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-medium">{longDate(String(c.on_date), locale)}</span>
                  <span className="text-neutral-700">
                    {c.closed ? t("hours.closedAllDay") : t("hours.openRange", { opens: hhmm(c.opens), closes: hhmm(c.closes) })}
                  </span>
                  {c.note || c.label ? <span className="text-neutral-600" dir="auto"> ({[c.label, c.note].filter(Boolean).join(", ")})</span> : null}
                  {c.greeting ? <span className="mt-0.5 block text-xs text-neutral-600" dir="auto">{t("hours.greetingThatDay", { greeting: c.greeting })}</span> : null}
                </span>
                {canEdit ? (
                  <form action={removeClosure}>
                    <input type="hidden" name="id" value={c.id} />
                    <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("hours.noSpecialDays")}</p>
        )}
        {canEdit ? (
          <form action={addClosure} className={`${panel} mt-4 flex flex-wrap items-end gap-3 p-4`}>
            <div>
              <label htmlFor="on_date" className={label}>{t("hours.date")}</label>
              <input id="on_date" name="on_date" type="date" min={since} required className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="kind" className={label}>{t("hours.thatDay")}</label>
              <select id="kind" name="kind" className={`${input} mt-1`}>
                <option value="closed">{t("hours.optionClosed")}</option>
                <option value="special">{t("hours.optionSpecial")}</option>
              </select>
            </div>
            <div>
              <label htmlFor="special-opens" className={label}>{t("hours.opens")}</label>
              <input id="special-opens" name="opens" type="time" defaultValue="09:00" className={`${input} mt-1`} />
            </div>
            <div>
              <label htmlFor="special-closes" className={label}>{t("hours.closes")}</label>
              <input id="special-closes" name="closes" type="time" defaultValue="13:00" className={`${input} mt-1`} />
            </div>
            {schedules.length > 1 ? (
              <div>
                <label htmlFor="closure-label" className={label}>{t("hours.appliesTo")}</label>
                <select id="closure-label" name="label" className={`${input} mt-1`}>
                  <option value="">{t("hours.everything")}</option>
                  {schedules.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            ) : null}
            <div>
              <label htmlFor="closure-note" className={label}>{t("hours.reason")}</label>
              <input id="closure-note" name="note" dir="auto" placeholder={t("hours.reasonPlaceholder")} maxLength={120} className={`${input} mt-1`} />
            </div>
            <div className="basis-full">
              <label htmlFor="closure-greeting" className={label}>{t("hours.greetingLabel")}</label>
              <input
                id="closure-greeting"
                name="greeting"
                dir="auto"
                maxLength={500}
                placeholder={t("hours.greetingPlaceholder")}
                className={`${input} mt-1`}
              />
              <p className="mt-1 text-xs text-neutral-600">{t("hours.specialNote")}</p>
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.adding")}>{t("hours.addDay")}</SubmitButton>
          </form>
        ) : null}
      </Section>

      {canEdit ? (
        <Section
          id="holidays"
          title="Holidays"
          intro="Tick the days you close and add them in one go. Islamic dates follow the Umm al-Qura calendar and are estimates: check them against your local announcement and change a day above if it moves."
        >
          <form action={addHolidays} className="space-y-4">
            <ul className={`${panel} grid gap-x-6 p-4 text-sm sm:grid-cols-2`}>
              {holidays.map((h) => {
                const added = closedDays.has(h.date);
                return (
                  <li key={h.key}>
                    <label className="flex items-center gap-3 py-1.5">
                      <input type="checkbox" name="holiday" value={h.key} disabled={added} className="h-4 w-4 accent-carbon" />
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{h.name}</span>
                        {h.estimated ? <span className="text-xs text-slate"> (estimated)</span> : null}
                        {added ? <span className="text-xs text-slate"> (already closed)</span> : null}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-neutral-600">{longDate(h.date, locale)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
            <SubmitButton className={btnQuiet} pendingText="Adding...">Add ticked holidays</SubmitButton>
          </form>
        </Section>
      ) : null}
    </div>
  );
}
