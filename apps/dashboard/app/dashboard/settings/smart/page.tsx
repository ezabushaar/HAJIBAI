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

function Card({ id, title, status, children, intro }: { id: string; title: string; status?: React.ReactNode; intro: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className={`${panel} scroll-mt-20 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-t`} className="text-[17px] font-semibold tracking-[-0.015em]">{title}</h2>
        {status}
      </div>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-600">{intro}</p>
      {children ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}

function hourName(h: number | null | undefined) {
  if (h == null || !Number.isFinite(h)) return "";
  if (h === 0 || h === 24) return "midnight";
  if (h === 12) return "noon";
  return h < 12 ? `${h} am` : `${h - 12} pm`;
}

function HourRange({ label: text, fromName, untilName, from, until, min, max }: { label: string; fromName: string; untilName: string; from: number; until: number; min: number; max: number }) {
  const starts = Array.from({ length: max - min }, (_, i) => min + i);
  const ends = Array.from({ length: max - min }, (_, i) => min + i + 1);
  return (
    <fieldset className="flex flex-wrap items-end gap-3">
      <legend className="mb-1 w-full text-sm font-medium text-carbon">{text}</legend>
      <label className="text-sm text-neutral-600">
        From
        <select name={fromName} defaultValue={from} className={`${input} mt-1 w-36`}>
          {starts.map((h) => <option key={h} value={h}>{hourName(h)}</option>)}
        </select>
      </label>
      <label className="text-sm text-neutral-600">
        Until
        <select name={untilName} defaultValue={until} className={`${input} mt-1 w-36`}>
          {ends.map((h) => <option key={h} value={h}>{h === 24 ? "midnight (any time)" : hourName(h)}</option>)}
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

      <Card
        id="callme"
        title="Have your receptionist call you"
        intro="Hear exactly what a caller hears. Your receptionist rings your phone from your business number and talks to you like a customer. Test calls are not added to your calls."
      >
        {canEdit ? <CallMe /> : <p className="text-sm text-neutral-600">Ask an owner or admin to run a test call.</p>}
      </Card>

      <Card
        id="hours"
        title="Calling hours"
        status={<span className={pill.idle}>{(c.team_call_from ?? 0) === 0 && (c.team_call_until ?? 24) === 24 ? "Your calls: any time" : `Your calls: ${hourName(c.team_call_from)} to ${hourName(c.team_call_until)}`}</span>}
        intro="When calls may go out, in your time zone. Your own calls from the Dialer can be any time you choose. Calls Hajib makes for you stay between 8 am and 9 pm, the hours US law allows for automated calls."
      >
        {canEdit ? (
          <form action={saveSmart} className="space-y-4">
            <input type="hidden" name="card" value="hours" />
            <HourRange label="Your calls (Dialer)" fromName="team_call_from" untilName="team_call_until" from={c.team_call_from ?? 0} until={c.team_call_until ?? 24} min={0} max={24} />
            <HourRange label="Hajib's calls (Have Hajib call)" fromName="ai_call_from" untilName="ai_call_until" from={c.ai_call_from ?? 9} until={c.ai_call_until ?? 20} min={8} max={21} />
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save hours</SubmitButton>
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
  );
}
