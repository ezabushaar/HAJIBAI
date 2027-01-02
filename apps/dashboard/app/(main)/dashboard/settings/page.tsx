import { applyPack, saveAbout, saveBasics, savePersona, setLanguages, setVoice } from "@/app/actions/settings";
import { PACKS } from "@/lib/core/packs";
import { FormError, SavedNote } from "@/components/notice";
import { Section, SettingGroup, SettingRow } from "@/components/page";
import { OpenFromHash } from "@/components/open-from-hash";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnAccent, btnQuiet, input, panel } from "@/components/ui";
import { VoicePreview } from "@/components/voice-preview";
import { DEFAULT_PERSONA, PERSONAS, personasFor, SPEEDS } from "@/lib/core/personas";
import { DEFAULT_VOICE, isVoice, LANGUAGES, speaksAllLanguages, VOICES } from "@/lib/core/voices";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("settings.title") };
}

// General: what callers hear first (greeting and voice) and how the business is described.
export default async function General({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const { data: cfg } = await supabase.from("receptionist_configs").select("greeting, published, voice, about, persona, speaking_speed, style_examples, languages").maybeSingle();
  // A voice that is no longer offered plays as the default on calls, so it shows as the default here.
  const currentVoice = cfg?.voice && isVoice(cfg.voice) ? cfg.voice : DEFAULT_VOICE;
  const voiceName = VOICES.find((v) => v.key === currentVoice)?.name ?? "Jacqueline";

  return (
    <div className="space-y-8">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      {canEdit ? (
        <details className={`${panel} p-4`}>
          <summary className="cursor-pointer list-none font-semibold">{t("pack.title")}</summary>
          <p className="mt-1 text-sm text-neutral-600">{t("pack.intro")}</p>
          <form action={applyPack} className="mt-3 flex flex-wrap items-end gap-3">
            <select name="pack" className={`${input} min-w-64`} aria-label={t("pack.title")}>
              {PACKS.map((p) => (
                <option key={p.key} value={p.key}>{t.maybe(`pack.${p.key}`) ?? p.name}</option>
              ))}
            </select>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("pack.apply")}</SubmitButton>
          </form>
        </details>
      ) : null}

      <Section id="greeting" title={t("general.greeting")} intro={t("general.greetingIntro")}>
        {canEdit ? (
          <form action={saveBasics} className="max-w-2xl space-y-3">
            <label htmlFor="greeting" className="sr-only">{t("general.greeting")}</label>
            <textarea id="greeting" name="greeting" dir="auto" defaultValue={cfg?.greeting ?? ""} rows={3} maxLength={500} required className={input} />
            <div className="flex flex-wrap gap-3">
              {cfg?.published ? (
                <>
                  <SubmitButton name="intent" value="live" className={btn} pendingText={t("common.saving")}>{t("general.saveChanges")}</SubmitButton>
                  <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText={t("general.takingOffline")}>{t("general.takeOffline")}</SubmitButton>
                </>
              ) : (
                <>
                  <SubmitButton name="intent" value="live" className={btnAccent} pendingText={t("general.goingLive")}>{t("general.goLive")}</SubmitButton>
                  <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText={t("common.saving")}>{t("general.saveDraft")}</SubmitButton>
                </>
              )}
            </div>
          </form>
        ) : (
          <p dir="auto" className={`${panel} max-w-2xl p-3 text-sm`}>{cfg?.greeting}</p>
        )}
      </Section>

      <OpenFromHash />
      <SettingGroup title={t("more.g.howSounds")}>
        <SettingRow id="persona" icon="smile" iconTone="ink" title={t("general.persona")} intro={t("general.personaIntro")} state={t.maybe(`persona.${cfg?.persona ?? DEFAULT_PERSONA}.name`) ?? PERSONAS.find((x) => x.key === (cfg?.persona ?? DEFAULT_PERSONA))?.name ?? ""} tone={"idle"}>
        {canEdit && cfg ? (
          <form action={savePersona} className="space-y-4">
            <fieldset className="grid gap-2 sm:grid-cols-3">
              <legend className="sr-only">{t("general.persona")}</legend>
              {personasFor(org.businessType, cfg.persona).map((p) => (
                <label key={p.key} className={`${panel} flex cursor-pointer items-start gap-3 p-3 has-checked:border-carbon`}>
                  <input type="radio" name="persona" value={p.key} defaultChecked={(cfg.persona ?? DEFAULT_PERSONA) === p.key} className="mt-1 h-4 w-4 accent-carbon" />
                  <span>
                    <span className="block text-sm font-medium">{t.maybe(`persona.${p.key}.name`) ?? p.name}</span>
                    <span className="block text-xs text-slate">{t.maybe(`persona.${p.key}.note`) ?? p.note}</span>
                    <span className="mt-2 block text-xs italic text-neutral-700">&ldquo;{t.maybe(`persona.${p.key}.sample`) ?? p.sample}&rdquo;</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-wrap items-center gap-3">
              <legend className="mb-1 text-sm font-medium">{t("general.speed")}</legend>
              {SPEEDS.map((sp) => (
                <label key={sp.key} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="speaking_speed" value={sp.key} defaultChecked={(cfg.speaking_speed ?? "normal") === sp.key} className="h-4 w-4 accent-carbon" />
                  {t.maybe(`speed.${sp.key}`) ?? sp.name}
                </label>
              ))}
            </fieldset>
            <div className="max-w-2xl">
              <label htmlFor="style-examples" className="text-sm font-medium">{t("general.example")}</label>
              <p className="text-xs text-slate">{t("general.exampleNote")}</p>
              <textarea
                id="style-examples"
                name="style_examples"
                dir="auto"
                rows={4}
                maxLength={1500}
                defaultValue={cfg.style_examples ?? ""}
                placeholder={t("general.examplePlaceholder")}
                className={`${input} mt-1`}
              />
            </div>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("general.savePersona")}</SubmitButton>
          </form>
        ) : (
          <p className="text-sm">{t.maybe(`persona.${PERSONAS.find((p) => p.key === cfg?.persona)?.key ?? DEFAULT_PERSONA}.name`) ?? "Warm front desk"}</p>
        )}
        </SettingRow>

        <SettingRow id="voice" icon="voice" iconTone="ink" title={t("general.voice")} intro={t("general.voiceIntro")} state={voiceName} tone={"idle"}>
        {canEdit && cfg ? (
          <form action={setVoice} className="space-y-3">
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">{t("general.voice")}</legend>
              {VOICES.map((v) => (
                <label
                  key={v.key}
                  className={`${panel} flex cursor-pointer items-start gap-3 p-3 hover:border-neutral-400 has-checked:border-carbon has-checked:shadow-[0_0_0_1px_var(--color-carbon)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600`}
                >
                  <input type="radio" name="voice" value={v.key} defaultChecked={currentVoice === v.key} className="mt-1 h-4 w-4 accent-carbon" />
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{v.name}</span>
                    <span className="block text-xs text-slate">{t.maybe(`voice.${v.key}`) ?? v.note}</span>
                    <span className="mt-2 block"><VoicePreview voice={v.key} name={v.name} locale={locale} /></span>
                  </span>
                </label>
              ))}
            </fieldset>
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("general.saveVoice")}</SubmitButton>
          </form>
        ) : (
          <p className="text-sm">{voiceName}</p>
        )}
        </SettingRow>

        <SettingRow id="languages" icon="globe" iconTone="ink" title={t("general.languages")} intro={t("general.languagesIntro")} state={(cfg?.languages ?? ["en", "ar"]).map((code: string) => t.maybe(`lang.${code}`) ?? code).join(", ")} tone={"idle"}>
        {canEdit && cfg ? (
          <form action={setLanguages} className="space-y-3">
            <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <legend className="sr-only">{t("general.languages")}</legend>
              {LANGUAGES.map((l) => (
                <label key={l.code} className={`${panel} flex cursor-pointer items-center gap-3 px-3 py-2 text-sm has-checked:border-carbon`}>
                  <input type="checkbox" name="languages" value={l.code} defaultChecked={(cfg.languages ?? ["en", "ar"]).includes(l.code)} className="h-4 w-4 accent-carbon" />
                  <span>
                    <span className="block font-medium">{t.maybe(`lang.${l.code}`) ?? l.name}</span>
                    <span className="block text-xs text-slate" dir="auto">{l.native}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {!speaksAllLanguages(currentVoice) && (cfg.languages ?? []).some((c: string) => c !== "en" && c !== "ar") ? (
              <p className="text-sm text-amber-800">{t("general.languagesVoiceNote")}</p>
            ) : null}
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        ) : (
          <p className="text-sm">{(cfg?.languages ?? ["en", "ar"]).map((c: string) => LANGUAGES.find((l) => l.code === c)?.name ?? c).join(", ")}</p>
        )}
        </SettingRow>

        <SettingRow id="about" icon="store" iconTone="ink" title={t("general.about")} intro={t("general.aboutIntro")} state={cfg?.about?.trim() ? t("more.s.written") : t("more.s.notSet")} tone={cfg?.about?.trim() ? "on" : "wait"}>
        {canEdit && cfg ? (
          <form action={saveAbout} className="max-w-2xl space-y-3">
            <label htmlFor="about-text" className="sr-only">{t("general.about")}</label>
            <textarea
              id="about-text"
              name="about"
              dir="auto"
              defaultValue={cfg.about ?? ""}
              rows={4}
              maxLength={1200}
              placeholder={t("general.aboutPlaceholder")}
              className={input}
            />
            <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("general.saveAbout")}</SubmitButton>
          </form>
        ) : cfg?.about ? (
          <p dir="auto" className={`${panel} max-w-2xl p-3 text-sm`}>{cfg.about}</p>
        ) : (
          <p className="text-sm text-neutral-600">{t("general.noAbout")}</p>
        )}
        </SettingRow>
      </SettingGroup>

      {!canEdit ? <p className="text-sm text-neutral-600">{t("general.onlyManager")}</p> : null}
    </div>
  );
}
