import type { Metadata } from "next";
import { saveAbout, saveBasics, savePersona, setVoice } from "@/app/actions/settings";
import { FormError, SavedNote } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnAccent, btnQuiet, input, panel } from "@/components/ui";
import { VoicePreview } from "@/components/voice-preview";
import { DEFAULT_PERSONA, PERSONAS, SPEEDS } from "@/lib/core/personas";
import { DEFAULT_VOICE, VOICES } from "@/lib/core/voices";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Receptionist" };

// General: what callers hear first (greeting and voice) and how the business is described.
export default async function General({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const canEdit = canManage(org.role);
  const { data: cfg } = await supabase.from("receptionist_configs").select("greeting, published, voice, about, persona, speaking_speed, style_examples").maybeSingle();
  const voiceName = VOICES.find((v) => v.key === (cfg?.voice ?? DEFAULT_VOICE))?.name ?? "Jacqueline";

  return (
    <div className="space-y-10">
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} />
          <SavedNote code={sp.saved} />
        </div>
      ) : null}

      <Section id="greeting" title="Greeting" intro="Spoken at the start of every call. It must tell callers they are speaking with an AI assistant.">
        {canEdit ? (
          <form action={saveBasics} className="max-w-2xl space-y-3">
            <label htmlFor="greeting" className="sr-only">Greeting</label>
            <textarea id="greeting" name="greeting" dir="auto" defaultValue={cfg?.greeting ?? ""} rows={3} maxLength={500} required className={input} />
            <div className="flex flex-wrap gap-3">
              {cfg?.published ? (
                <>
                  <SubmitButton name="intent" value="live" className={btn} pendingText="Saving...">Save changes</SubmitButton>
                  <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText="Taking offline...">Take offline</SubmitButton>
                </>
              ) : (
                <>
                  <SubmitButton name="intent" value="live" className={btnAccent} pendingText="Going live...">Approve and go live</SubmitButton>
                  <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText="Saving...">Save as draft</SubmitButton>
                </>
              )}
            </div>
          </form>
        ) : (
          <p dir="auto" className={`${panel} max-w-2xl p-3 text-sm`}>{cfg?.greeting}</p>
        )}
      </Section>

      <Section id="persona" title="Personality" intro="How the receptionist talks with callers. The rules on safety and facts never change.">
        {canEdit && cfg ? (
          <form action={savePersona} className="space-y-4">
            <fieldset className="grid gap-2 sm:grid-cols-3">
              <legend className="sr-only">Personality</legend>
              {PERSONAS.map((p) => (
                <label key={p.key} className={`${panel} flex cursor-pointer items-start gap-3 p-3 has-checked:border-carbon`}>
                  <input type="radio" name="persona" value={p.key} defaultChecked={(cfg.persona ?? DEFAULT_PERSONA) === p.key} className="mt-1 h-4 w-4 accent-carbon" />
                  <span>
                    <span className="block text-sm font-medium">{p.name}</span>
                    <span className="block text-xs text-slate">{p.note}</span>
                    <span className="mt-2 block text-xs italic text-neutral-700">&ldquo;{p.sample}&rdquo;</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <fieldset className="flex flex-wrap items-center gap-3">
              <legend className="mb-1 text-sm font-medium">Talking speed</legend>
              {SPEEDS.map((sp) => (
                <label key={sp.key} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="speaking_speed" value={sp.key} defaultChecked={(cfg.speaking_speed ?? "normal") === sp.key} className="h-4 w-4 accent-carbon" />
                  {sp.name}
                </label>
              ))}
            </fieldset>
            <div className="max-w-2xl">
              <label htmlFor="style-examples" className="text-sm font-medium">Your own example, optional</label>
              <p className="text-xs text-slate">A few lines showing how you like calls to sound. Used for style only, never as facts.</p>
              <textarea
                id="style-examples"
                name="style_examples"
                dir="auto"
                rows={4}
                maxLength={1500}
                defaultValue={cfg.style_examples ?? ""}
                placeholder={"Caller: Do you deliver?\nReceptionist: We do! Whereabouts are you located?"}
                className={`${input} mt-1`}
              />
            </div>
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save personality</SubmitButton>
          </form>
        ) : (
          <p className="text-sm">{PERSONAS.find((p) => p.key === cfg?.persona)?.name ?? "Warm front desk"}</p>
        )}
      </Section>

      <Section id="voice" title="Voice" intro="The voice callers hear. Press play to hear a sample in English or Arabic, then save the one you like.">
        {canEdit && cfg ? (
          <form action={setVoice} className="space-y-3">
            <fieldset className="grid gap-2 sm:grid-cols-2">
              <legend className="sr-only">Voice</legend>
              {VOICES.map((v) => (
                <label
                  key={v.key}
                  className={`${panel} flex cursor-pointer items-start gap-3 p-3 hover:border-neutral-400 has-checked:border-carbon has-checked:shadow-[0_0_0_1px_var(--color-carbon)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600`}
                >
                  <input type="radio" name="voice" value={v.key} defaultChecked={(cfg.voice ?? DEFAULT_VOICE) === v.key} className="mt-1 h-4 w-4 accent-carbon" />
                  <span className="flex-1">
                    <span className="block text-sm font-medium">{v.name}</span>
                    <span className="block text-xs text-slate">{v.note}</span>
                    <span className="mt-2 block"><VoicePreview voice={v.key} name={v.name} /></span>
                  </span>
                </label>
              ))}
            </fieldset>
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save voice</SubmitButton>
          </form>
        ) : (
          <p className="text-sm">{voiceName}</p>
        )}
      </Section>

      <Section
        id="about"
        title="About your business"
        intro="A few sentences in your own words: what you do and who you serve. The receptionist uses this to describe you, so write only what is true."
      >
        {canEdit && cfg ? (
          <form action={saveAbout} className="max-w-2xl space-y-3">
            <label htmlFor="about-text" className="sr-only">About your business</label>
            <textarea
              id="about-text"
              name="about"
              dir="auto"
              defaultValue={cfg.about ?? ""}
              rows={4}
              maxLength={1200}
              placeholder="We are a family-run wholesale distributor serving convenience stores across Indiana since 2012."
              className={input}
            />
            <SubmitButton className={btnQuiet} pendingText="Saving...">Save description</SubmitButton>
          </form>
        ) : cfg?.about ? (
          <p dir="auto" className={`${panel} max-w-2xl p-3 text-sm`}>{cfg.about}</p>
        ) : (
          <p className="text-sm text-neutral-600">No description yet.</p>
        )}
      </Section>

      {!canEdit ? <p className="text-sm text-neutral-600">Only an owner or admin of the organization can change these settings.</p> : null}
    </div>
  );
}
