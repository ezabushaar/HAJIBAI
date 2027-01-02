import { RowIcon, type RowIconName } from "@/components/row-icon";
import { OpenFromHash } from "@/components/open-from-hash";
import { saveSmart } from "@/app/actions/settings";
import { FormError, SavedNote } from "@/components/notice";
import { CallMe } from "@/components/call-me";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, input, label, panel, pill } from "@/components/ui";
import { translator, type Locale } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { integrationStatus } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("smart.title") };
}

// v6: each feature is one row (name and state); its settings open in place when tapped. A feature
// with nothing to set (always on) shows its one-line explanation instead of opening.
const SMART_ICONS: Record<string, RowIconName> = { callme: "callme", hours: "clock", honest: "honest", upset: "heart", listen: "headset", briefing: "digest", revenue: "money", sound: "room", hold: "hold", orders: "bag", prayer: "moon" };

function Card({ id, title, status, children, intro }: { id: string; title: string; status?: React.ReactNode; intro: React.ReactNode; children?: React.ReactNode }) {
  const head = (
    <>
      {SMART_ICONS[id] ? <RowIcon name={SMART_ICONS[id]} tone={children ? "teal" : "ink"} /> : null}
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <span id={`${id}-t`} className="text-[16px] font-semibold text-ink">{title}</span>
        {status}
      </span>
    </>
  );
  if (!children) {
    return (
      <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-20 border-b border-line py-4 last:border-b-0">
        <div className="flex items-center gap-4">{head}</div>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-600 sm:ps-14">{intro}</p>
      </section>
    );
  }
  return (
    <details id={id} className="hj-row group scroll-mt-20 border-b border-line last:border-b-0">
      <summary aria-labelledby={`${id}-t`} className="-mx-3 flex min-h-[4.5rem] cursor-pointer list-none items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 [&::-webkit-details-marker]:hidden">
        {head}
        <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-[transform,background-color] duration-200 group-hover:bg-white group-open:rotate-90 rtl:-scale-x-100">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </span>
      </summary>
      <div className="hj-row-body pb-6 pt-1 sm:ps-14">
        <p className="mb-4 max-w-2xl text-sm leading-relaxed text-neutral-600">{intro}</p>
        {children}
      </div>
    </details>
  );
}

function hourName(h: number | null | undefined, locale: Locale = "en") {
  if (h == null || !Number.isFinite(h)) return "";
  const t = translator(locale);
  if (h === 0 || h === 24) return t("callHours.midnight");
  if (h === 12) return t("callHours.noon");
  return h < 12 ? t("callHours.am", { h }) : t("callHours.pm", { h: h - 12 });
}

function HourRange({ label: text, fromName, untilName, from, until, min, max, locale }: { label: string; fromName: string; untilName: string; from: number; until: number; min: number; max: number; locale: Locale }) {
  const t = translator(locale);
  const starts = Array.from({ length: max - min }, (_, i) => min + i);
  const ends = Array.from({ length: max - min }, (_, i) => min + i + 1);
  return (
    <fieldset className="flex flex-wrap items-end gap-3">
      <legend className="mb-1 w-full text-sm font-medium text-carbon">{text}</legend>
      <label className="text-sm text-neutral-600">
        {t("callHours.from")}
        <select name={fromName} defaultValue={from} className={`${input} mt-1 w-36`}>
          {starts.map((h) => <option key={h} value={h}>{hourName(h, locale)}</option>)}
        </select>
      </label>
      <label className="text-sm text-neutral-600">
        {t("callHours.until")}
        <select name={untilName} defaultValue={until} className={`${input} mt-1 w-36`}>
          {ends.map((h) => <option key={h} value={h}>{h === 24 ? t("callHours.anyTimeEnd") : hourName(h, locale)}</option>)}
        </select>
      </label>
    </fieldset>
  );
}

const On = ({ on, locale }: { on: boolean; locale: Locale }) => {
  const t = translator(locale);
  return <span className={on ? pill.success : pill.idle}>{on ? t("smart.on") : t("smart.off")}</span>;
};

function Toggle({ card, name, on, canEdit, locale }: { card: string; name: string; on: boolean; canEdit: boolean; locale: Locale }) {
  if (!canEdit) return null;
  const t = translator(locale);
  return (
    <form action={saveSmart}>
      <input type="hidden" name="card" value={card} />
      <input type="hidden" name={name} value={on ? "0" : "1"} />
      <SubmitButton className={on ? btnQuiet : btn} pendingText={t("common.saving")}>{on ? t("smart.turnOff") : t("smart.turnOn")}</SubmitButton>
    </form>
  );
}

// The things that set HAJIB apart, each in its own card with one clear switch.
const HOLD_KEYS = ["music", "nasheed_1", "nasheed_2", "silence"] as const;
type HoldKey = (typeof HOLD_KEYS)[number];
const holdKey = (v: unknown): HoldKey => (HOLD_KEYS as readonly string[]).includes(String(v)) ? (v as HoldKey) : "music";

export default async function SmartFeatures({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const { data: c } = await supabase
    .from("receptionist_configs")
    // "*" so the page still opens before a new column's migration has run.
    .select("*")
    .maybeSingle();
  const emails = integrationStatus().callEmails;
  if (!c) return <p className="text-sm text-neutral-600">{t("smart.setupFirst")}</p>;

  return (
    <div className="space-y-5">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      <OpenFromHash />
      <div className="rounded-2xl border border-line bg-white px-5">
      <Card
        id="callme"
        title={t("callMe.title")}
        intro={t("callMe.intro")}
      >
        {canEdit ? <CallMe locale={locale} /> : <p className="text-sm text-neutral-600">{t("callMe.askAdmin")}</p>}
      </Card>

      <Card
        id="hours"
        title={t("callHours.title")}
        status={<span className={pill.idle}>{(c.team_call_from ?? 0) === 0 && (c.team_call_until ?? 24) === 24 ? t("callHours.yoursAny") : t("callHours.yoursRange", { from: hourName(c.team_call_from, locale), until: hourName(c.team_call_until, locale) })}</span>}
        intro={t("callHours.intro")}
      >
        {canEdit ? (
          <form action={saveSmart} className="space-y-4">
            <input type="hidden" name="card" value="hours" />
            <HourRange label={t("callHours.yours")} fromName="team_call_from" untilName="team_call_until" from={c.team_call_from ?? 0} until={c.team_call_until ?? 24} min={0} max={24} locale={locale} />
            <HourRange label={t("callHours.hajibs")} fromName="ai_call_from" untilName="ai_call_until" from={c.ai_call_from ?? 9} until={c.ai_call_until ?? 20} min={8} max={21} locale={locale} />
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("callHours.save")}</SubmitButton>
          </form>
        ) : null}
      </Card>

      <Card
        id="honest"
        title={t("smart.honest.title")}
        status={<span className={pill.live}>{t("smart.alwaysOn")}</span>}
        intro={t("smart.honest.intro")}
      />

      <Card
        id="upset"
        title={t("smart.upset.title")}
        status={<span className={pill.live}>{t("smart.alwaysOn")}</span>}
        intro={t("smart.upset.intro")}
      />

      <Card
        id="listen"
        title={t("smart.listen.title")}
        status={<On on={!!c.live_listen} locale={locale} />}
        intro={t("smart.listen.intro")}
      >
        <Toggle card="listen" name="live_listen" on={!!c.live_listen} canEdit={canEdit} locale={locale} />
      </Card>

      <Card
        id="briefing"
        title={t("smart.briefing.title")}
        status={<On on={!!c.morning_briefing} locale={locale} />}
        intro={
          <>
            {t("smart.briefing.intro")}
            {!emails ? ` ${t("callEmails.notReady")}` : ""}
          </>
        }
      >
        <Toggle card="briefing" name="morning_briefing" on={!!c.morning_briefing} canEdit={canEdit} locale={locale} />
      </Card>

      <Card
        id="revenue"
        title={t("smart.revenue.title")}
        status={c.job_value_cents && c.close_rate ? <span className={pill.success}>{t("smart.set")}</span> : <span className={pill.idle}>{t("smart.notSet")}</span>}
        intro={t("smart.revenue.intro")}
      >
        {canEdit ? (
          <form action={saveSmart} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="card" value="revenue" />
            <div className="w-40">
              <label htmlFor="job_value" className={label}>{t("smart.revenue.jobValue")}</label>
              <input id="job_value" name="job_value" inputMode="decimal" defaultValue={c.job_value_cents ? String(c.job_value_cents / 100) : ""} placeholder="250" className={`${input} mt-1`} />
            </div>
            <div className="w-40">
              <label htmlFor="close_rate" className={label}>{t("smart.revenue.closeRate")}</label>
              <input id="close_rate" name="close_rate" type="number" min={0} max={100} defaultValue={c.close_rate || ""} placeholder="30" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
      </Card>

      <Card
        id="sound"
        title={t("smart.sound.title")}
        status={
          c.background_sound && c.background_sound !== "off" ? (
            <span className={pill.success}>{t(`smart.sound.${c.background_sound === "busy" ? "busy" : "office"}`)}</span>
          ) : (
            <span className={pill.idle}>{t("smart.sound.off")}</span>
          )
        }
        intro={t("smart.sound.intro")}
      >
        {canEdit ? (
          <form action={saveSmart} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="card" value="sound" />
            <div>
              <label htmlFor="background_sound" className={label}>{t("smart.sound.label")}</label>
              <select id="background_sound" name="background_sound" defaultValue={c.background_sound ?? "off"} className={`${input} mt-1 w-56`}>
                <option value="off">{t("smart.sound.off")}</option>
                <option value="office">{t("smart.sound.office")}</option>
                <option value="busy">{t("smart.sound.busy")}</option>
              </select>
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
        <p className="mt-2 text-xs text-slate">{t("smart.sound.help")}</p>
      </Card>

      <Card
        id="hold"
        title={t("smart.hold.title")}
        status={<span className={pill.success}>{t(`smart.hold.${holdKey(c.hold_sound)}`)}</span>}
        intro={t("smart.hold.intro")}
      >
        {canEdit ? (
          <form action={saveSmart} className="space-y-3">
            <input type="hidden" name="card" value="hold" />
            <fieldset className="space-y-2">
              <legend className="sr-only">{t("smart.hold.title")}</legend>
              {HOLD_KEYS.map((k) => (
                <label key={k} className="flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 px-3 py-2 text-sm has-[:checked]:border-neutral-900">
                  <input type="radio" name="hold_sound" value={k} defaultChecked={holdKey(c.hold_sound) === k} />
                  <span className="min-w-32 font-medium">{t(`smart.hold.${k}`)}</span>
                  {k.startsWith("nasheed") ? <audio controls preload="none" src={`/hold/${k.replace("_", "-")}.mp3`} className="h-8 max-w-full" /> : null}
                </label>
              ))}
            </fieldset>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
      </Card>

      <Card
        id="orders"
        title={t("smart.orders.title")}
        status={<On on={!!c.orders_enabled} locale={locale} />}
        intro={t("smart.orders.intro")}
      >
        {canEdit ? (
          <form action={saveSmart} className="max-w-2xl space-y-3">
            <input type="hidden" name="card" value="orders" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="orders_enabled" value="1" defaultChecked={!!c.orders_enabled} className="h-4 w-4 accent-carbon" />
              {t("smart.orders.enable")}
            </label>
            <div>
              <label htmlFor="order_instructions" className={label}>{t("smart.orders.notes")}</label>
              <textarea
                id="order_instructions"
                name="order_instructions"
                rows={3}
                maxLength={1500}
                dir="auto"
                defaultValue={c.order_instructions ?? ""}
                placeholder={t("smart.orders.placeholder")}
                className={`${input} mt-1`}
              />
              <p className="mt-1 text-xs text-slate">{t("smart.orders.help")}</p>
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
      </Card>

      <Card
        id="prayer"
        title={t("smart.prayer.title")}
        status={c.prayer_city ? <span className={pill.success} dir="auto">{c.prayer_city}</span> : <span className={pill.idle}>{t("smart.notSet")}</span>}
        intro={
          <>
            {t("smart.prayer.intro")}
            {c.persona !== "masjid" ? ` ${t("smart.prayer.anyPersona")}` : ""}
          </>
        }
      >
        {canEdit ? (
          <form action={saveSmart} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="card" value="prayer" />
            <div className="w-48">
              <label htmlFor="prayer_city" className={label}>{t("smart.prayer.city")}</label>
              <input id="prayer_city" name="prayer_city" maxLength={80} defaultValue={c.prayer_city ?? ""} placeholder="Indianapolis" className={`${input} mt-1`} />
            </div>
            <div className="w-48">
              <label htmlFor="prayer_country" className={label}>{t("smart.prayer.country")}</label>
              <input id="prayer_country" name="prayer_country" maxLength={80} defaultValue={c.prayer_country ?? ""} placeholder="United States" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
        <p className="mt-2 text-xs text-slate">{t("smart.prayer.help")}</p>
      </Card>
      </div>
    </div>
  );
}
