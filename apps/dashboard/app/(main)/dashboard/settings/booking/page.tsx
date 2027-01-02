import { OpenFromHash } from "@/components/open-from-hash";
import { addService, cancelBookingAction, disconnectCalendar, removeService, saveBookingRules } from "@/app/actions/booking";
import { FormError, SavedNote } from "@/components/notice";
import { SettingGroup, SettingRow } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { dateLocale } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("booking.title") };
}

type Service = { id: string; name: string; minutes: number; price_note: string };
type Booking = { id: string; service_name: string; starts_at: string; caller_name: string; caller_phone: string; status: string };

// Appointments: connect a calendar, list what can be booked, set the rules. The receptionist then
// offers free times on calls and books them straight into the calendar.
export default async function BookingPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const c = config();
  const [cfgRes, servicesRes, hoursRes, bookingsRes, connRes] = await Promise.all([
    supabase
      .from("receptionist_configs")
      .select("timezone, booking_enabled, booking_hours_label, booking_buffer_minutes, booking_notice_hours, booking_days_ahead")
      .maybeSingle(),
    supabase.from("booking_services").select("id, name, minutes, price_note").eq("active", true).order("created_at"),
    supabase.from("hours_windows").select("label"),
    supabase
      .from("bookings")
      .select("id, service_name, starts_at, caller_name, caller_phone, status")
      .gte("starts_at", new Date().toISOString())
      .eq("status", "booked")
      .order("starts_at")
      .limit(20),
    // Tokens never leave the server; only the provider, account and last error are shown.
    adminDb().from("calendar_connections").select("provider, account_email, last_error").eq("organization_id", org.id).maybeSingle(),
  ]);
  const cfg = cfgRes.data as Record<string, unknown> | null;
  const services = (servicesRes.data ?? []) as Service[];
  const schedules = [...new Set((hoursRes.data ?? []).map((h) => String(h.label)))];
  const upcoming = (bookingsRes.data ?? []) as Booking[];
  const conn = connRes.data as { provider: string; account_email: string; last_error: string | null } | null;
  const tz = (cfg?.timezone as string) || "America/New_York";
  const enabled = !!cfg?.booking_enabled;
  const ready = !!conn && services.length > 0 && schedules.length > 0;
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString(dateLocale(locale), { timeZone: tz, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <div className="space-y-10">
      {sp.error ? <FormError code={sp.error} locale={locale} /> : null}
      {sp.saved ? <SavedNote code={sp.saved} locale={locale} /> : null}

      <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <div className="min-w-0">
          <p className="text-lg font-semibold">{t("booking.title")}</p>
          <p className="text-sm text-neutral-600">{enabled && ready ? t("booking.statusOn") : t("booking.statusOff")}</p>
        </div>
        <span className={enabled && ready ? pill.success : pill.idle}>{enabled && ready ? t("booking.on") : t("booking.off")}</span>
      </div>

      <OpenFromHash />
      <SettingGroup title={t("more.g.booking")}>
      <SettingRow id="calendar" icon="calendar" iconTone="teal" title={t("booking.calendar")} intro={t("booking.calendarIntro")} state={conn ? (conn.last_error ? t("more.s.problem") : t("more.s.connectedTo", { name: conn.provider === "google" ? "Google Calendar" : "Outlook" })) : t("more.s.notConnected")} tone={conn ? (conn.last_error ? "wait" : "on") : "wait"}>
        {conn ? (
          <div className={`${panel} space-y-3 p-4`}>
            <p className="text-sm">
              <span className="font-medium">{conn.provider === "google" ? "Google Calendar" : "Microsoft Outlook"}</span>
              {conn.account_email ? <span className="text-neutral-600"> · {conn.account_email}</span> : null}
            </p>
            {conn.last_error ? <p className="text-sm text-red-700">{t("booking.calendarError")}</p> : null}
            {canEdit ? (
              <form action={disconnectCalendar}>
                <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("booking.disconnect")}</SubmitButton>
              </form>
            ) : null}
          </div>
        ) : canEdit ? (
          <div className="flex flex-wrap gap-3">
            {c.googleCalendar ? <a href="/api/calendar/google/start" className={btnSmall}>{t("booking.connectGoogle")}</a> : null}
            {c.microsoftCalendar ? <a href="/api/calendar/microsoft/start" className={btnSmall}>{t("booking.connectMicrosoft")}</a> : null}
            {!c.googleCalendar && !c.microsoftCalendar ? <p className="text-sm text-neutral-600">{t("booking.notAvailable")}</p> : null}
          </div>
        ) : (
          <p className="text-sm text-neutral-600">{t("booking.noCalendar")}</p>
        )}
      </SettingRow>

      <SettingRow id="services" icon="list" iconTone="teal" title={t("booking.services")} intro={t("booking.servicesIntro")} state={services.length === 1 ? t("more.s.serviceOne") : services.length ? t("more.s.services", { n: services.length }) : t("more.s.noneYet")} tone={services.length ? "on" : "wait"}>
        {services.length ? (
          <ul className="space-y-2">
            {services.map((s) => (
              <li key={s.id} className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <span className="min-w-0">
                  <span className="block font-medium" dir="auto">{s.name}</span>
                  <span className="block text-sm text-neutral-600">
                    {t("booking.minutes", { n: s.minutes })}
                    {s.price_note ? <bdi dir="auto"> · {s.price_note}</bdi> : null}
                  </span>
                </span>
                {canEdit ? (
                  <form action={removeService}>
                    <input type="hidden" name="id" value={s.id} />
                    <SubmitButton className={btnQuiet} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("booking.noServices")}</p>
        )}
        {canEdit ? (
          <details className="mt-4" open={!services.length}>
            <summary className={`${btnSmall} w-fit cursor-pointer list-none`}>+ {t("booking.addService")}</summary>
            <form action={addService} className={`${panel} mt-3 max-w-xl space-y-4 p-4 sm:p-5`}>
              <div>
                <label htmlFor="svc-name" className={label}>{t("booking.serviceName")}</label>
                <input id="svc-name" name="name" dir="auto" required maxLength={80} placeholder={t("booking.serviceNamePlaceholder")} className={`${input} mt-1 w-full`} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="svc-min" className={label}>{t("booking.length")}</label>
                  <input id="svc-min" name="minutes" type="number" min={5} max={480} step={5} defaultValue={30} className={`${input} mt-1 w-full`} />
                </div>
                <div>
                  <label htmlFor="svc-price" className={label}>{t("booking.price")}</label>
                  <input id="svc-price" name="price" dir="auto" maxLength={80} placeholder={t("booking.pricePlaceholder")} className={`${input} mt-1 w-full`} />
                </div>
              </div>
              <SubmitButton className={btnSmall} pendingText={t("common.adding")}>{t("booking.addService")}</SubmitButton>
            </form>
          </details>
        ) : null}
      </SettingRow>

      <SettingRow id="rules" icon="clock" iconTone="teal" title={t("booking.rules")} intro={t("booking.rulesIntro")} state={t("more.s.bookRules", { days: Number(cfg?.booking_days_ahead ?? 14), notice: Number(cfg?.booking_notice_hours ?? 2) })} tone={"idle"}>
        {canEdit ? (
          <form action={saveBookingRules} className="max-w-xl space-y-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="enabled" defaultChecked={enabled} className="h-4 w-4 accent-carbon" />
              {t("booking.enable")}
            </label>
            {!ready ? <p className="text-sm text-amber-800">{t("booking.needs")}</p> : null}
            <div>
              <label htmlFor="bk-hours" className={label}>{t("booking.hours")}</label>
              <select id="bk-hours" name="hours_label" defaultValue={(cfg?.booking_hours_label as string) ?? ""} className={`${input} mt-1 w-full sm:w-72`}>
                <option value="">{schedules[0] ?? t("booking.noHours")}</option>
                {schedules.slice(1).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="bk-buffer" className={label}>{t("booking.buffer")}</label>
                <input id="bk-buffer" name="buffer" type="number" min={0} max={120} step={5} defaultValue={Number(cfg?.booking_buffer_minutes ?? 0)} className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="bk-notice" className={label}>{t("booking.notice")}</label>
                <input id="bk-notice" name="notice" type="number" min={0} max={168} defaultValue={Number(cfg?.booking_notice_hours ?? 2)} className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="bk-days" className={label}>{t("booking.daysAhead")}</label>
                <input id="bk-days" name="days" type="number" min={1} max={180} defaultValue={Number(cfg?.booking_days_ahead ?? 30)} className={`${input} mt-1 w-full`} />
              </div>
            </div>
            <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
      </SettingRow>

      <SettingRow id="upcoming" icon="holiday" iconTone="blue" title={t("booking.upcoming")} intro={t("booking.upcomingIntro")} state={upcoming.length ? t("more.s.upcoming", { n: upcoming.length }) : t("more.s.noneYet")} tone={upcoming.length ? "on" : "idle"}>
        {upcoming.length ? (
          <ul className="space-y-2">
            {upcoming.map((b) => (
              <li key={b.id} className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <span className="min-w-0">
                  <span className="block font-medium">{fmt(b.starts_at)}</span>
                  <span className="block text-sm text-neutral-600" dir="auto">
                    {b.service_name} · {b.caller_name}
                    {b.caller_phone ? ` · ${b.caller_phone}` : ""}
                  </span>
                </span>
                {canEdit ? (
                  <form action={cancelBookingAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <SubmitButton className={`${btnQuiet} text-red-700`} pendingText={t("common.saving")}>{t("booking.cancel")}</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("booking.noUpcoming")}</p>
        )}
      </SettingRow>
      </SettingGroup>
    </div>
  );
}
