import { addCallReason, blockNumber, removeCallReason, saveCallerTexts, saveCallHandling, saveChat, savePrivacy, saveRecording, saveEmailAlerts, saveWebhook, unblockNumber } from "@/app/actions/settings";
import { cleanLinks } from "@/lib/core/caller-text";
import { config } from "@/lib/server/env";
import { textingLive, type RegistrationStatus } from "@/lib/core/text-registration";
import { TextRegistration } from "@/components/text-registration";
import { FormError, SavedNote } from "@/components/notice";
import { SettingGroup, SettingRow } from "@/components/page";
import { OpenFromHash } from "@/components/open-from-hash";
import { SubmitButton } from "@/components/submit-button";
import { btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { ltr, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { integrationStatus } from "@/lib/server/env";

export async function generateMetadata() {
  return { title: (await getT()).t("callSettings.title") };
}

// Calls: how a call starts and ends, why people call, and who is never answered.
export default async function CallSettings({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; reg_problem?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const emailReady = integrationStatus().callEmails;
  const canEdit = canManage(org.role);
  const [cfg, blocked, reasons] = await Promise.all([
    supabase
      .from("receptionist_configs")
      .select("transcripts_enabled, silence_seconds, max_call_minutes, goodbye, after_hours_greeting, webhook_url, email_alerts")
      .maybeSingle(),
    supabase.from("blocked_numbers").select("id, e164, note").order("created_at", { ascending: false }),
    supabase.from("call_reasons").select("id, title, instructions").order("position"),
  ]);
  const c = cfg.data;
  // Read on its own: before the texts migration these columns are missing and the rest still loads.
  const texts = (await supabase.from("receptionist_configs").select("caller_texts_enabled, caller_text_links, caller_text_address").maybeSingle()).data as {
    caller_texts_enabled?: boolean;
    caller_text_links?: unknown;
    caller_text_address?: string;
  } | null;
  const textLinks = cleanLinks(texts?.caller_text_links);
  // Texting registration (10DLC) for this business. Missing before migration 0064: then null.
  const regRow = (await supabase.from("text_registrations").select("*").maybeSingle()).data as (Record<string, unknown> & { status?: RegistrationStatus }) | null;
  const { data: nums } = await supabase.from("phone_numbers").select("carrier, label, created_at").order("created_at");
  const mainNum = (nums ?? []).find((n) => n.label !== "Direct line");
  const carrier = mainNum ? (mainNum.carrier === "telnyx" ? "telnyx" : "twilio") : null;
  // Email updates. The mode and weekly columns arrive with migration 0065; before it they are missing.
  const mail = (await supabase.from("receptionist_configs").select("morning_briefing, call_email_mode, weekly_digest").maybeSingle()).data as {
    morning_briefing?: boolean;
    call_email_mode?: string;
    weekly_digest?: boolean;
  } | null;
  const emailMode = c?.email_alerts === false ? "off" : mail?.call_email_mode === "important" ? "important" : "all";
  const emailState = [
    emailMode === "all" ? t("callEmails.s.all") : emailMode === "important" ? t("callEmails.s.important") : null,
    mail?.morning_briefing ? t("callEmails.s.daily") : null,
    mail?.weekly_digest ? t("callEmails.s.weekly") : null,
  ].filter(Boolean).join(locale === "ar" ? "، " : ", ") || t("more.s.off");
  const smsLive = textingLive(config().callerSms, regRow?.status);
  const regProblems = String(sp.reg_problem ?? "").split(",").filter(Boolean);
  const rec = (await supabase.from("receptionist_configs").select("recording_enabled, recording_days").maybeSingle()).data as {
    recording_enabled?: boolean;
    recording_days?: number;
  } | null;
  const recordingLive = config().recordingReady;
  const chat = (await supabase.from("receptionist_configs").select("chat_enabled, chat_key").maybeSingle()).data as { chat_enabled?: boolean; chat_key?: string | null } | null;
  const site = config().siteUrl;
  const priv = (await supabase.from("receptionist_configs").select("privacy_mode, transcript_days").maybeSingle()).data as { privacy_mode?: boolean; transcript_days?: number | null } | null;

  return (
    <div className="space-y-8">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      <a href="/dashboard/settings/smart" className={`${panel} flex items-center justify-between gap-3 p-5 hover:border-neutral-300`}>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold">{t("nav.smart")}</span>
          <span className="block text-sm text-neutral-600">{t("more.smartLine")}</span>
        </span>
        <span aria-hidden className="text-xl text-neutral-400 rtl:-scale-x-100">›</span>
      </a>

      <OpenFromHash />
      <SettingGroup title={t("more.g.calls")}>
        <SettingRow id="handling" icon="phone" iconTone="teal" title={t("callSettings.handling")} intro={t("callSettings.handlingIntro")} state={c?.transcripts_enabled ? t("more.s.transcripts") : t("more.s.noTranscripts")} tone={c?.transcripts_enabled ? "on" : "idle"}>
        {canEdit && c ? (
          <form action={saveCallHandling} className={`${panel} max-w-2xl space-y-5 p-4 sm:p-5`}>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="transcripts_enabled" defaultChecked={!!c.transcripts_enabled} className="mt-1 h-4 w-4 accent-carbon" />
              <span>
                <span className="block text-sm font-medium">{t("callSettings.transcripts")}</span>
                <span className="block text-xs text-slate">{t("callSettings.transcriptsNote")}</span>
              </span>
            </label>
            <div>
              <label htmlFor="after-hours" className={label}>{t("callSettings.afterHours")}</label>
              <input
                id="after-hours"
                name="after_hours_greeting"
                dir="auto"
                maxLength={500}
                defaultValue={c.after_hours_greeting ?? ""}
                placeholder={t("callSettings.afterHoursPlaceholder")}
                className={`${input} mt-1`}
              />
              <p className="mt-1 text-xs text-slate">{t("callSettings.afterHoursNote")}</p>
            </div>
            <div>
              <label htmlFor="goodbye" className={label}>{t("callSettings.goodbye")}</label>
              <input id="goodbye" name="goodbye" dir="auto" maxLength={300} defaultValue={c.goodbye ?? ""} placeholder={t("callSettings.goodbyePlaceholder")} className={`${input} mt-1`} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="silence" className={label}>{t("callSettings.silence")}</label>
                <input id="silence" name="silence_seconds" type="number" min={10} max={300} defaultValue={c.silence_seconds ?? 30} className={`${input} mt-1 w-32`} />
                <p className="mt-1 text-xs text-slate">{t("callSettings.silenceNote")}</p>
              </div>
              <div>
                <label htmlFor="max-minutes" className={label}>{t("callSettings.maxMinutes")}</label>
                <input id="max-minutes" name="max_call_minutes" type="number" min={2} max={60} defaultValue={c.max_call_minutes ?? 15} className={`${input} mt-1 w-32`} />
                <p className="mt-1 text-xs text-slate">{t("callSettings.maxMinutesNote")}</p>
              </div>
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("callSettings.save")}</SubmitButton>
          </form>
        ) : c ? (
          <p className="text-sm text-neutral-600">{c.transcripts_enabled ? t("callSettings.transcriptsOn") : t("callSettings.transcriptsOff")}</p>
        ) : null}
        </SettingRow>
        <SettingRow id="reasons" icon="list" iconTone="teal" title={t("callSettings.reasons")} intro={t("callSettings.reasonsIntro")} state={reasons.data?.length ? t("more.s.reasons", { n: reasons.data.length }) : t("more.s.noneYet")} tone={reasons.data?.length ? "on" : "idle"}>
        {reasons.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {reasons.data.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium" dir="auto">{r.title}</span>
                  <span className="block text-neutral-600" dir="auto">{r.instructions}</span>
                </span>
                {canEdit ? (
                  <form action={removeCallReason}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("callSettings.noReasons")}</p>
        )}
        {canEdit ? (
          <form action={addCallReason} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <label htmlFor="reason-title" className={label}>{t("callSettings.reason")}</label>
              <input id="reason-title" name="title" dir="auto" required maxLength={80} placeholder={t("callSettings.reasonPlaceholder")} className={`${input} mt-1`} />
            </div>
            <div className="min-w-0 flex-1 basis-64">
              <label htmlFor="reason-steps" className={label}>{t("callSettings.whatToAsk")}</label>
              <input
                id="reason-steps"
                name="instructions"
                dir="auto"
                required
                maxLength={1000}
                placeholder={t("callSettings.whatToAskPlaceholder")}
                className={`${input} mt-1`}
              />
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.adding")}>{t("callSettings.addReason")}</SubmitButton>
          </form>
        ) : null}
        </SettingRow>
        <SettingRow id="blocked" icon="block" iconTone="teal" title={t("callSettings.blocked")} intro={t("callSettings.blockedIntro")} state={blocked.data?.length ? t("more.s.blocked", { n: blocked.data.length }) : t("more.s.noneYet")} tone={"idle"}>
        {blocked.data?.length ? (
          <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
            {blocked.data.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="font-mono tabular-nums">{ltr(formatPhone(b.e164))}</span>
                  {b.note ? <span className="text-neutral-600" dir="auto"> ({b.note})</span> : null}
                </span>
                {canEdit ? (
                  <form action={unblockNumber}>
                    <input type="hidden" name="id" value={b.id} />
                    <SubmitButton className={btnSmall} pendingText={t("callSettings.unblocking")}>{t("callSettings.unblock")}</SubmitButton>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-600">{t("callSettings.noBlocked")}</p>
        )}
        {canEdit ? (
          <form action={blockNumber} className="mt-4 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <label htmlFor="block-number" className={label}>{t("callSettings.phone")}</label>
              <input id="block-number" name="number" dir="ltr" required inputMode="tel" autoComplete="off" placeholder="(317) 555-0100" className={`${input} mt-1`} />
            </div>
            <div className="w-full sm:w-56">
              <label htmlFor="block-note" className={label}>{t("common.optionalNote")}</label>
              <input id="block-note" name="note" dir="auto" maxLength={120} placeholder={t("callSettings.notePlaceholder")} className={`${input} mt-1`} />
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("callSettings.blocking")}>{t("callSettings.block")}</SubmitButton>
          </form>
        ) : null}
        </SettingRow>
        {config().textingFeature ? (
          <>
        <SettingRow id="texts" icon="sms" iconTone="teal" title={t("texts.title")} intro={t("texts.intro")} state={texts?.caller_texts_enabled ? (smsLive ? t("more.s.on") : t("more.s.onWaiting")) : t("more.s.off")} tone={texts?.caller_texts_enabled ? (smsLive ? "on" : "wait") : "idle"}>
        {!smsLive ? <p className="mb-3 text-sm text-amber-800">{t("texts.notLive")}</p> : null}
        {canEdit ? (
          <form action={saveCallerTexts} className="max-w-xl space-y-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="enabled" defaultChecked={!!texts?.caller_texts_enabled} className="h-4 w-4 accent-carbon" />
              {t("texts.enable")}
            </label>
            <div>
              <label htmlFor="text-address" className={label}>{t("texts.address")}</label>
              <input id="text-address" name="address" dir="auto" maxLength={200} defaultValue={texts?.caller_text_address ?? ""} placeholder="123 Main St, Indianapolis, IN 46222" className={`${input} mt-1 w-full`} />
            </div>
            <fieldset className="space-y-2">
              <legend className={label}>{t("texts.links")}</legend>
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[10rem_1fr]">
                  <input name="link_label" dir="auto" maxLength={40} defaultValue={textLinks[i]?.label ?? ""} placeholder={i === 0 ? t("texts.labelPlaceholder") : ""} aria-label={t("texts.linkLabel")} className={input} />
                  <input name="link_url" type="url" dir="ltr" maxLength={300} defaultValue={textLinks[i]?.url ?? ""} placeholder={i === 0 ? "https://" : ""} aria-label={t("texts.linkUrl")} className={input} />
                </div>
              ))}
            </fieldset>
            <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
        </SettingRow>
        <SettingRow
          id="texting-registration"
          icon="shield"
          iconTone="blue"
          title={t("reg.title")}
          intro={t("reg.rowIntro")}
          state={t(`reg.state.${regRow?.status ?? "none"}` as MessageKey)}
          tone={regRow?.status === "approved" ? "on" : regRow?.status && regRow.status !== "draft" ? "wait" : "idle"}
        >
          <TextRegistration reg={regRow as never} manager={canEdit} carrier={carrier} problems={regProblems} />
        </SettingRow>
          </>
        ) : null}
      </SettingGroup>

      <SettingGroup title={t("more.g.privacy")}>
        <SettingRow id="privacy" icon="shield" iconTone="sand" title={t("priv.title")} intro={t("priv.intro")} state={priv?.privacy_mode ? t("more.s.on") : t("more.s.off")} tone={priv?.privacy_mode ? "on" : "idle"}>
        {canEdit ? (
          <form action={savePrivacy} className="max-w-xl space-y-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="enabled" defaultChecked={!!priv?.privacy_mode} className="h-4 w-4 accent-carbon" />
              {t("priv.enable")}
            </label>
            <div>
              <label htmlFor="priv-days" className={label}>{t("priv.days")}</label>
              <input id="priv-days" name="days" type="number" min={1} max={365} defaultValue={priv?.transcript_days ?? ""} className={`${input} mt-1 w-32`} />
            </div>
            <p className="text-xs text-neutral-600">{t("priv.baa")}</p>
            <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
        </SettingRow>
        <SettingRow id="recording" icon="record" iconTone="sand" title={t("rec.title")} intro={t("rec.intro")} state={rec?.recording_enabled ? (recordingLive ? t("more.s.recDays", { n: rec.recording_days ?? 30 }) : t("more.s.onWaiting")) : t("more.s.off")} tone={rec?.recording_enabled ? (recordingLive ? "on" : "wait") : "idle"}>
        {!recordingLive ? <p className="mb-3 text-sm text-amber-800">{t("rec.notLive")}</p> : null}
        {canEdit ? (
          <form action={saveRecording} className="max-w-xl space-y-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="enabled" defaultChecked={!!rec?.recording_enabled} className="h-4 w-4 accent-carbon" />
              {t("rec.enable")}
            </label>
            <div>
              <label htmlFor="rec-days" className={label}>{t("rec.days")}</label>
              <input id="rec-days" name="days" type="number" min={1} max={365} defaultValue={rec?.recording_days ?? 30} className={`${input} mt-1 w-32`} />
            </div>
            <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
        </SettingRow>
      </SettingGroup>

      <SettingGroup title={t("more.g.connections")}>
        <SettingRow
          id="emails"
          icon="mail"
          iconTone="blue"
          title={t("callEmails.title")}
          intro={t("callEmails.intro")}
          state={emailState}
          tone={emailMode === "off" && !mail?.morning_briefing && !mail?.weekly_digest ? "idle" : emailReady ? "on" : "wait"}
        >
          {canEdit && c ? (
            <form action={saveEmailAlerts} className="max-w-xl space-y-5">
              <fieldset className="space-y-2">
                <legend className={label}>{t("callEmails.afterCall")}</legend>
                {(["all", "important", "off"] as const).map((m) => (
                  <label key={m} className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm has-[:checked]:border-teal-600 has-[:checked]:bg-mint/50">
                    <input type="radio" name="call_email_mode" value={m} defaultChecked={emailMode === m} className="mt-0.5 h-4 w-4 accent-carbon" />
                    <span>
                      <span className="font-medium">{t(`callEmails.mode.${m}` as MessageKey)}</span>
                      <span className="block text-neutral-600">{t(`callEmails.mode.${m}.help` as MessageKey)}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <fieldset className="space-y-2">
                <legend className={label}>{t("callEmails.summaries")}</legend>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="morning_briefing" value="1" defaultChecked={!!mail?.morning_briefing} className="h-4 w-4 accent-carbon" />
                  {t("callEmails.daily")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="weekly_digest" value="1" defaultChecked={!!mail?.weekly_digest} className="h-4 w-4 accent-carbon" />
                  {t("callEmails.weekly")}
                </label>
              </fieldset>
              <p className="text-xs text-neutral-600">{t("callEmails.who")}</p>
              <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
              {!emailReady ? <p className="text-sm text-slate">{t("callEmails.notReady")}</p> : null}
            </form>
          ) : null}
        </SettingRow>
        <SettingRow id="chat" icon="chat" iconTone="blue" title={t("chat.title")} intro={t("chat.intro")} state={chat?.chat_enabled ? t("more.s.on") : t("more.s.off")} tone={chat?.chat_enabled ? "on" : "idle"}>
        {canEdit ? (
          <form action={saveChat} className="max-w-xl space-y-4">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="enabled" defaultChecked={!!chat?.chat_enabled} className="h-4 w-4 accent-carbon" />
              {t("chat.enable")}
            </label>
            <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
        {chat?.chat_enabled && chat.chat_key ? (
          <div className="mt-4 max-w-2xl space-y-2">
            <p className="text-sm">{t("chat.embed")}</p>
            <pre dir="ltr" className="overflow-x-auto rounded-xl bg-neutral-900 p-3 text-xs text-white">{`<script src="${site}/hajib-chat.js" data-key="${chat.chat_key}" async></script>`}</pre>
            <a href={`/chat/${chat.chat_key}`} target="_blank" rel="noreferrer" className="text-sm underline">{t("chat.try")}</a>
          </div>
        ) : null}
        </SettingRow>
        <SettingRow id="integrations" icon="plug" iconTone="blue" title={t("webhook.title", { apps: ltr("Zapier, Make") })} intro={t("webhook.intro")} state={c?.webhook_url ? t("more.s.connected") : t("more.s.notSet")} tone={c?.webhook_url ? "on" : "idle"}>
        {canEdit && c ? (
          <form action={saveWebhook} className="flex max-w-2xl flex-wrap items-end gap-3">
            <div className="min-w-72 flex-1">
              <label htmlFor="webhook" className={label}>{t("webhook.label", { scheme: "https" })}</label>
              <input id="webhook" name="webhook_url" type="url" inputMode="url" dir="ltr" maxLength={500} defaultValue={c.webhook_url ?? ""} placeholder="https://hooks.zapier.com/hooks/catch/..." className={`${input} mt-1`} />
              <p className="mt-1 text-xs text-slate">{t("webhook.help", { app: ltr("Webhooks by Zapier"), trigger: ltr("Catch Hook") })}</p>
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : null}
        </SettingRow>
      </SettingGroup>
    </div>
  );
}
