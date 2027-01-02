import { composeNotification } from "@/lib/core/notify";
import { OpenFromHash } from "@/components/open-from-hash";
import { addRecipient, removeRecipient, updateRecipient } from "@/app/actions/notifications";
import { FormError, Notice, SavedNote } from "@/components/notice";
import { SettingGroup, SettingRow, Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { MAX_RECIPIENTS } from "@/lib/core/notify";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { config, integrationStatus } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("notify.metaTitle") };
}

// English names of each send status. The page shows them through notify.status.<key>.
const STATUS: Record<string, { text: string; cls: string }> = {
  pending: { text: "Waiting", cls: pill.idle },
  sending: { text: "Sending", cls: pill.idle },
  sent: { text: "Sent", cls: pill.success },
  would_send: { text: "Not sent (sending is off)", cls: pill.warning },
  failed: { text: "Failed", cls: pill.danger },
};

const show = (channel: string, address: string) => (channel === "sms" ? formatPhone(address) : address);

// Notifications: who hears about a new caller message right away, by email or text.
export default async function NotificationSettings({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const statusText = (key: string, english: string) => t.maybe(`notify.status.${key}`) ?? english;
  const canEdit = canManage(org.role);
  const status = integrationStatus();
  const [recipients, recent] = await Promise.all([
    supabase.from("notification_recipients").select("id, channel, address, enabled, urgent_only").order("created_at"),
    supabase
      .from("notification_outbox")
      .select("id, channel, address, status, attempts, created_at, last_error")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  const list = recipients.data ?? [];

  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      {!status.realOutbound ? (
        <Notice tone="warn">
          {t("notify.off")}
        </Notice>
      ) : null}

      <Section
        id="recipients"
        title={t("notify.title")}
        intro={t("notify.intro")}
      >
        {list.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium">{r.channel === "sms" ? t("notify.text") : t("notify.email")}</span>
                  <span className={r.channel === "sms" ? "font-mono tabular-nums" : ""} dir="ltr">{show(r.channel, r.address)}</span>
                  {!r.enabled ? <span className={`${pill.idle} ms-2`}>{t("notify.off.pill")}</span> : r.urgent_only ? <span className={`${pill.warning} ms-2`}>{t("notify.urgentOnly")}</span> : null}
                </span>
                {canEdit ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <form action={updateRecipient} className="flex items-center gap-3">
                      <input type="hidden" name="id" value={r.id} />
                      <label className="flex items-center gap-1.5 text-[13px]">
                        <input type="checkbox" name="enabled" defaultChecked={r.enabled} className="h-4 w-4 accent-carbon" />
                        {t("notify.on")}
                      </label>
                      <label className="flex items-center gap-1.5 text-[13px]">
                        <input type="checkbox" name="urgent_only" defaultChecked={r.urgent_only} className="h-4 w-4 accent-carbon" />
                        {t("notify.urgentOnly")}
                      </label>
                      <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
                    </form>
                    <form action={removeRecipient}>
                      <input type="hidden" name="id" value={r.id} />
                      <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                    </form>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("notify.nobody")}</p>
        )}
        {canEdit && list.length < MAX_RECIPIENTS ? (
          <form action={addRecipient} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-36">
              <label htmlFor="notify-channel" className={label}>{t("notify.how")}</label>
              <select id="notify-channel" name="channel" defaultValue="email" className={`${input} mt-1`}>
                <option value="email">{t("notify.email")}</option>
                <option value="sms">{t("notify.textMessage")}</option>
              </select>
            </div>
            <div className="min-w-0 flex-1 basis-64">
              <label htmlFor="notify-address" className={label}>{t("notify.address")}</label>
              <input
                id="notify-address"
                name="address"
                required
                maxLength={254}
                autoComplete="off"
                dir="ltr"
                placeholder={t("notify.addressPlaceholder", { email: "frontdesk@example.com", phone: "(317) 555-0100" })}
                className={`${input} mt-1`}
              />
            </div>
            <label className="flex h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="urgent_only" className="h-4 w-4 accent-carbon" />
              {t("notify.urgentOnly")}
            </label>
            <SubmitButton className={btnQuiet} pendingText={t("common.adding")}>{t("notify.add")}</SubmitButton>
          </form>
        ) : canEdit ? (
          <p className="mt-4 text-sm text-neutral-600">{t("notify.full", { n: MAX_RECIPIENTS })}</p>
        ) : null}
      </Section>

      <OpenFromHash />
      <SettingGroup title={t("tpl.g")}>
        <SettingRow id="preview" icon="mail" iconTone="blue" title={t("tpl.title")} intro={t("tpl.intro")} state={t("tpl.state")}>
          {(() => {
            // The real templates, filled with a made-up caller, so this is exactly what is sent.
            const sample = composeNotification(
              { id: "sample", organization_id: org.id, message_id: "sample", channel: "email", address: "", attempts: 0, caller_name: t("tpl.sampleName"), callback_phone: "+13175550100", callback_email: null, body: t("tpl.sampleBody"), urgency: "normal", org_name: org.name },
              config().siteUrl || "https://hajib.ai",
            );
            return (
              <div className="grid gap-5 lg:grid-cols-[1fr_18rem]">
                <figure>
                  <figcaption className="mb-2 text-sm font-medium text-neutral-600">{t("tpl.email")} · <span className="text-ink" dir="auto">{sample.subject}</span></figcaption>
                  <iframe title={t("tpl.email")} sandbox="" srcDoc={sample.html} className="h-[28rem] w-full rounded-2xl border border-line bg-white" />
                </figure>
                <figure>
                  <figcaption className="mb-2 text-sm font-medium text-neutral-600">{t("tpl.sms")}</figcaption>
                  <div className="rounded-3xl bg-canvas p-4">
                    <p className="rounded-2xl rounded-ss-md bg-white p-3 text-sm leading-relaxed text-ink shadow-[0_1px_2px_rgba(10,26,31,.06)]" dir="ltr">{sample.sms}</p>
                  </div>
                  <p className="mt-3 text-xs text-neutral-600">{t("tpl.note")}</p>
                </figure>
              </div>
            );
          })()}
        </SettingRow>
      </SettingGroup>

      <SettingGroup title={t("more.g.sent")}>
      <SettingRow id="log" icon="history" iconTone="blue" title={t("notify.recent")} intro={t("notify.recentIntro")} state={recent.data?.length ? t("more.s.recent", { n: recent.data.length }) : t("more.s.noneYet")} tone={"idle"}>
        {recent.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {recent.data.map((n) => {
              const s = STATUS[n.status] ?? STATUS.pending!;
              return (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className={n.channel === "sms" ? "font-mono tabular-nums" : ""} dir="ltr">{show(n.channel, n.address)}</span>
                    {n.status === "failed" && n.last_error ? <span className="block text-xs text-neutral-600" dir="auto">{n.last_error}</span> : null}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={s.cls}>{statusText(STATUS[n.status] ? n.status : "pending", s.text)}</span>
                    <time className="text-xs text-neutral-600" dateTime={n.created_at}>
                      {new Date(n.created_at).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                    </time>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("notify.none")}</p>
        )}
      </SettingRow>
      </SettingGroup>
    </div>
  );
}
