import { OpenFromHash } from "@/components/open-from-hash";
import { addClosure, deleteSchedule, removeClosure, saveWeek, setTimezone } from "@/app/actions/settings";
import { WeekEditor } from "@/components/week-editor";
import { FormError, SavedNote } from "@/components/notice";
import { SettingGroup, SettingRow, Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { TimezoneSelect } from "@/components/timezone-select";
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

export default async function Hours({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; tab?: string }> }) {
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
  const asked = typeof sp.tab === "string" ? sp.tab.trim().slice(0, 40) : "";
  const current = asked || schedules[0] || "Office";
  const tabs = schedules.includes(current) ? schedules : [...schedules, current];
  const weekOf = (name: string) =>
    [0, 1, 2, 3, 4, 5, 6].map((d) =>
      windows.filter((w) => w.label === name && w.weekday === d).slice(0, 2).map((w) => ({ opens: hhmm(w.opens), closes: hhmm(w.closes) })),
    );
  // What a caller hears about today, in the business's own time zone.
  const zone = cfg.data?.timezone || "America/New_York";
  const todayIdx = (["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const).indexOf(
    new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: zone }).format(new Date()) as "Mon",
  );
  const todayRanges = weekOf(current)[todayIdx] ?? [];
  const nice = (v: string) =>
    new Date(`2000-01-01T${v}:00`).toLocaleTimeString(dateLocale(locale), { hour: "numeric", minute: "2-digit" });
  const todayLine = todayRanges.length
    ? t("week.openToday", { name: current, opens: nice(todayRanges[0]!.opens), closes: nice(todayRanges[todayRanges.length - 1]!.closes) })
    : t("week.closedToday", { name: current });

  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      <Section id="week" title={t("week.title")} intro={t("week.intro")}>
        <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label={t("hours.title")}>
          {tabs.map((name) => (
            <a
              key={name}
              aria-current={name === current ? "true" : undefined}
              href={`?tab=${encodeURIComponent(name)}#week`}
              className={`inline-flex h-11 items-center rounded-full px-5 text-[15px] font-semibold ${name === current ? "bg-carbon text-white" : "bg-[#eef2ef] text-carbon hover:bg-[#e4e8e5]"}`}
              dir="auto"
            >
              {name}
            </a>
          ))}
          {canEdit ? (
            <form method="get" action="#week" className="flex items-center gap-2">
              <label htmlFor="new-tab" className="sr-only">{t("week.newSchedule")}</label>
              <input id="new-tab" name="tab" maxLength={40} dir="auto" placeholder={t("week.newPlaceholder")} className={`${input} h-11 w-56 py-0`} />
              <button className={btnSmall}>{t("week.create")}</button>
            </form>
          ) : null}
        </div>
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-[999_1_560px]">
            <WeekEditor
              key={current}
              label={current}
              initial={weekOf(current)}
              action={saveWeek}
              canEdit={canEdit}
              text={{
                days: DAY_KEYS.map((k) => t(k)),
                quick: t("week.quick"),
                presets: [t("week.preset.weekdays"), t("week.preset.everyday"), t("week.preset.allday"), t("week.preset.clear")],
                copyAll: t("week.copyAll"),
                addTime: t("week.addTime"),
                removeTime: t("week.removeTime"),
                to: t("week.to"),
                closed: t("hours.closed"),
                save: t("week.save", { name: current }),
                saving: t("common.saving"),
                badTime: t("week.badTime"),
                dayOn: DAY_KEYS.map((k) => t("week.dayOn", { day: t(k) })),
              }}
            />
          </div>
          <aside className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
            <div className="rounded-3xl bg-mint p-5">
              <p className="text-sm font-semibold text-teal-800">{t("week.today")}</p>
              <p className="mt-1 text-[15px] leading-relaxed" dir="auto">{todayLine}</p>
            </div>
            {canEdit && cfg.data ? (
              <form action={setTimezone} className={`${panel} flex flex-col gap-3 p-5`}>
                <label htmlFor="timezone" className={label}>{t("week.timezone")}</label>
                <TimezoneSelect zones={zones} initial={cfg.data.timezone} className={input} />
                <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("hours.saveZone")}</SubmitButton>
              </form>
            ) : null}
            {canEdit && schedules.includes(current) ? (
              <form action={deleteSchedule}>
                <input type="hidden" name="label" value={current} />
                <SubmitButton className={`${link} text-sm`} pendingText={t("common.removing")}>{t("week.deleteSchedule", { name: current })}</SubmitButton>
              </form>
            ) : null}
          </aside>
        </div>
      </Section>
      <OpenFromHash />
      <SettingGroup title={t("more.g.special")}>
      <SettingRow id="closures" icon="holiday" iconTone="sand" title={t("hours.closuresTitle")} intro={t("hours.closuresIntro")} state={closures.data?.length ? t("more.s.closures", { n: closures.data.length }) : t("more.s.noneYet")} tone={closures.data?.length ? "on" : "idle"}>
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
      </SettingRow>
      </SettingGroup>
    </div>
  );
}
