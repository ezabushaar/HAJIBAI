import { checkTextRegistration, saveTextRegistration } from "@/app/actions/texting";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, btnSmall, input, label } from "@/components/ui";
import { canEdit, ENTITY_TYPES, formatEin, US_STATES, VERTICALS, type RegistrationForm, type RegistrationStatus } from "@/lib/core/text-registration";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n/messages";

type Reg = Partial<RegistrationForm> & { status?: RegistrationStatus; reason?: string | null; filed_at?: string | null } | null;

// Texting registration for this business, filed under its own name (design v6 settings row body).
export async function TextRegistration({ reg, manager, carrier, problems }: { reg: Reg; manager: boolean; carrier: "telnyx" | "twilio" | null; problems: string[] }) {
  const { t } = await getT();
  const status = reg?.status;
  const bad = new Set(problems);
  const field = (name: keyof RegistrationForm, opts: { type?: string; dir?: "ltr" | "auto"; max?: number; auto?: string; placeholder?: string } = {}) => (
    <div>
      <label htmlFor={`reg-${name}`} className={label}>{t(`reg.f.${name}` as MessageKey)}</label>
      <input
        id={`reg-${name}`}
        name={name}
        type={opts.type ?? "text"}
        dir={opts.dir ?? "auto"}
        maxLength={opts.max ?? 120}
        autoComplete={opts.auto}
        placeholder={opts.placeholder}
        defaultValue={name === "ein" ? formatEin(String(reg?.ein ?? "")) : String(reg?.[name] ?? "")}
        aria-invalid={bad.has(name) || undefined}
        aria-describedby={bad.has(name) ? `reg-${name}-err` : undefined}
        className={`${input} mt-1 w-full ${bad.has(name) ? "!border-danger" : ""}`}
      />
      {bad.has(name) ? <p id={`reg-${name}-err`} className="mt-1 text-xs text-danger-text">{t(`reg.e.${name}` as MessageKey)}</p> : null}
    </div>
  );

  if (carrier === "twilio") return <p className="text-sm text-neutral-700">{t("reg.twilio")}</p>;
  if (!carrier) return <p className="text-sm text-neutral-700">{t("reg.noNumber")}</p>;

  if (status === "approved") {
    return <p role="status" className="rounded-2xl bg-mint p-4 text-sm text-mint-ink">{t("reg.approved")}</p>;
  }
  if (status === "requested" || status === "filing" || status === "carrier_review") {
    return (
      <div className="space-y-3" aria-live="polite">
        <div className="rounded-2xl bg-sand/40 p-4 text-sm text-ink">
          <p className="font-semibold">{t(`reg.s.${status}` as MessageKey)}</p>
          <p className="mt-1 text-neutral-700">{t(`reg.s.${status}.body` as MessageKey)}</p>
        </div>
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div><dt className="text-neutral-600">{t("reg.f.legal_name")}</dt><dd dir="auto">{reg?.legal_name}</dd></div>
          <div><dt className="text-neutral-600">{t("reg.f.ein")}</dt><dd dir="ltr" className="font-mono">{formatEin(String(reg?.ein ?? ""))}</dd></div>
        </dl>
        {status === "carrier_review" ? (
          <form action={checkTextRegistration}>
            <SubmitButton className={btnQuiet} pendingText={t("reg.checking")}>{t("reg.check")}</SubmitButton>
          </form>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {status === "rejected" || status === "failed" ? (
        <div role="alert" className="rounded-2xl bg-danger-subtle p-4 text-sm text-danger-text">
          <p className="font-semibold">{t(status === "rejected" ? "reg.rejected" : "reg.failed")}</p>
          {reg?.reason ? <p className="mt-1" dir="auto">{reg.reason}</p> : null}
          <p className="mt-1">{t("reg.fixResend")}</p>
        </div>
      ) : (
        <p className="text-sm text-neutral-700">{t("reg.intro")}</p>
      )}
      {manager && canEdit(status) ? (
        <form action={saveTextRegistration} className="max-w-xl space-y-4">
          <div>
            <label htmlFor="reg-entity_type" className={label}>{t("reg.f.entity_type")}</label>
            <select id="reg-entity_type" name="entity_type" defaultValue={reg?.entity_type ?? "PRIVATE_PROFIT"} className={`${input} mt-1 w-full`}>
              {ENTITY_TYPES.map((e) => <option key={e} value={e}>{t(`reg.entity.${e}` as MessageKey)}</option>)}
            </select>
          </div>
          {field("legal_name", { auto: "organization" })}
          {field("display_name", { max: 60 })}
          {field("ein", { dir: "ltr", max: 10, placeholder: "12-3456789" })}
          {field("street", { auto: "address-line1" })}
          <div className="grid gap-3 sm:grid-cols-[1fr_7rem_8rem]">
            {field("city", { max: 60, auto: "address-level2" })}
            <div>
              <label htmlFor="reg-state" className={label}>{t("reg.f.state")}</label>
              <select id="reg-state" name="state" defaultValue={reg?.state || "IN"} className={`${input} mt-1 w-full`} aria-invalid={bad.has("state") || undefined}>
                {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            {field("postal", { dir: "ltr", max: 5, auto: "postal-code" })}
          </div>
          {field("website", { type: "url", dir: "ltr", max: 200, placeholder: "https://" })}
          <div className="grid gap-3 sm:grid-cols-2">
            {field("contact_email", { type: "email", dir: "ltr", max: 254, auto: "email" })}
            {field("contact_phone", { type: "tel", dir: "ltr", max: 20, auto: "tel", placeholder: "(317) 555-0100" })}
          </div>
          <div>
            <label htmlFor="reg-vertical" className={label}>{t("reg.f.vertical")}</label>
            <select id="reg-vertical" name="vertical" defaultValue={reg?.vertical ?? "PROFESSIONAL"} className={`${input} mt-1 w-full`}>
              {VERTICALS.map((v) => <option key={v} value={v}>{t(`reg.v.${v}` as MessageKey)}</option>)}
            </select>
          </div>
          <p className="text-xs text-neutral-600">{t("reg.legal")}</p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton name="intent" value="send" className={btn} pendingText={t("reg.sending")}>{t("reg.send")}</SubmitButton>
            <SubmitButton name="intent" value="save" className={btnSmall} pendingText={t("common.saving")}>{t("reg.saveDraft")}</SubmitButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}
