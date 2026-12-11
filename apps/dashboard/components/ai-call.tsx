"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { translator, type Locale, type MessageKey } from "@/lib/i18n/messages";
import { NOTE_MAX, PURPOSES, type Purpose } from "@/lib/core/outbound";
import { btn, btnSmall, input, label } from "@/components/ui";

const errorText = (t: ReturnType<typeof translator>, code: string) =>
  t.maybe(`outbound.error.${code}`) ?? t("outbound.error.voice_unavailable");

// "Have Hajib call": pick a reason (and a note for "something else"), then the receptionist calls.
// Give either the number to call or a message whose callback number is called. The caller ID is
// chosen on the server from the business's own number.
export function AiCallButton({
  to,
  messageId,
  locale = "en",
  defaultPurpose = "return_missed_call",
  open: startOpen = false,
  buttonClass,
  buttonLabel,
}: {
  to?: string;
  messageId?: string;
  locale?: Locale;
  defaultPurpose?: Purpose;
  open?: boolean;
  buttonClass?: string;
  buttonLabel?: string;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [purpose, setPurpose] = useState<Purpose>(defaultPurpose);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const id = `ai-${messageId ?? to ?? "x"}`.replace(/[^\w-]/g, "");

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (!to && !messageId) {
      setResult({ tone: "bad", text: errorText(t, "invalid_number") });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/outbound/ai-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, messageId, purpose, note }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setResult({ tone: "bad", text: errorText(t, body.error ?? "voice_unavailable") });
      else if (body.status === "not_attempted") setResult({ tone: "bad", text: t("aiCall.notDialed") });
      else {
        setResult({ tone: "ok", text: t("aiCall.queued") });
        setOpen(false);
      }
      router.refresh();
    } catch {
      setResult({ tone: "bad", text: errorText(t, "voice_unavailable") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      {!open ? (
        <button type="button" className={buttonClass ?? btnSmall} onClick={() => setOpen(true)}>
          {buttonLabel ?? t("aiCall.button")}
        </button>
      ) : (
        <form onSubmit={start} className="mt-2 grid gap-3 rounded-2xl bg-[#f4f7f7] p-4">
          <div>
            <label htmlFor={`${id}-why`} className={label}>{t("aiCall.why")}</label>
            <select id={`${id}-why`} value={purpose} onChange={(e) => setPurpose(e.target.value as Purpose)} className={`${input} mt-1`}>
              {PURPOSES.map((p) => (
                <option key={p} value={p}>{t(`aiCall.purpose.${p}` as MessageKey)}</option>
              ))}
            </select>
          </div>
          {/* What Hajib should say or ask. Needed for "something else", useful for every reason. */}
          <div>
            <label htmlFor={`${id}-note`} className={label}>{purpose === "custom" ? t("aiCall.note") : t("aiCall.instructions")}</label>
            <textarea
              id={`${id}-note`}
              dir="auto"
              rows={3}
              maxLength={NOTE_MAX}
              required={purpose === "custom"}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("aiCall.notePlaceholder")}
              className={`${input} mt-1`}
            />
            <p className="mt-1 text-xs text-neutral-600">{t("aiCall.noteHelp")}</p>
          </div>
          <div className="flex gap-2">
            <button className={btn} disabled={busy}>{busy ? t("aiCall.starting") : t("aiCall.start")}</button>
            <button type="button" className={btnSmall + " h-10"} onClick={() => setOpen(false)}>{t("aiCall.cancel")}</button>
          </div>
        </form>
      )}
      {result ? (
        <p role="status" className={`mt-2 text-sm ${result.tone === "ok" ? "text-teal-800" : "text-danger-text"}`}>{result.text}</p>
      ) : null}
    </div>
  );
}
