"use client";

import { useActionState, useState } from "react";
import { createKey, type KeyState } from "@/app/actions/integrations";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, label } from "@/components/ui";
import { translator, type Locale, type MessageKey } from "@/lib/i18n/messages";

// Make a key. It is shown once, here, with a copy button; afterwards only its first part is shown.
export function ApiKeyForm({ locale = "en" }: { locale?: Locale }) {
  const t = translator(locale);
  const [state, action] = useActionState(createKey, { status: "idle" } as KeyState);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  return (
    <div className="space-y-4">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="key-name" className={label}>{t("api.keyName")}</label>
          <input id="key-name" name="name" required maxLength={60} placeholder={t("api.keyNamePlaceholder")} className={`${input} mt-1`} />
        </div>
        <label className="flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="write" value="1" className="h-4 w-4 accent-carbon" />
          {t("api.canWrite")}
        </label>
        <SubmitButton className={btn} pendingText={t("api.creating")}>{t("api.create")}</SubmitButton>
      </form>
      {state.status === "created" ? (
        <div role="status" className="hj-pop rounded-2xl bg-carbon p-4 text-white">
          <div className="text-sm font-semibold">{t("api.createdTitle", { name: state.name })}</div>
          <p className="mt-1 text-xs text-white/70">{t("api.createdOnce")}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-white/10 px-3 py-2 font-mono text-[13px]" dir="ltr">{state.key}</code>
            <button
              type="button"
              className={`${btnSmall} border-white/20 bg-white text-carbon`}
              onClick={async () => {
                await navigator.clipboard.writeText(state.key);
                setCopied(true);
              }}
            >
              {copied ? t("api.copied") : t("api.copy")}
            </button>
          </div>
          <div className="mt-4 text-sm font-semibold">{t("api.claudeLinkTitle")}</div>
          <p className="mt-1 text-xs text-white/70">{t("api.claudeLinkHow")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-white/10 px-3 py-2 font-mono text-[13px]" dir="ltr">{`${typeof window === "undefined" ? "" : window.location.origin}/api/mcp/${state.key}`}</code>
            <button
              type="button"
              className={`${btnSmall} border-white/20 bg-white text-carbon`}
              onClick={async () => {
                await navigator.clipboard.writeText(`${window.location.origin}/api/mcp/${state.key}`);
                setLinkCopied(true);
              }}
            >
              {linkCopied ? t("api.copied") : t("api.copy")}
            </button>
          </div>
        </div>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="rounded-xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{t(`api.error.${state.code}` as MessageKey)}</p>
      ) : null}
    </div>
  );
}
