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
    .select("live_listen, morning_briefing, orders_enabled, order_instructions, prayer_city, prayer_country, job_value_cents, close_rate, persona")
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
        intro="Hear exactly what a caller hears. Your receptionist rings your phone from your business number and talks to you like a customer. Up to 5 test calls a day, 3 minutes each, not added to your calls."
      >
        {canEdit ? <CallMe /> : <p className="text-sm text-neutral-600">Ask an owner or admin to run a test call.</p>}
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
