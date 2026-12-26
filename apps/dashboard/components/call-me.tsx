"use client";

import { useState } from "react";
import { translator, type Locale, type MessageKey } from "@/lib/i18n/messages";

const ERRORS = ["bad_number", "no_greeting", "no_number", "limit", "role", "not_configured", "call_failed", "telnyx_outbound_off"];

// The receptionist rings your phone, so you hear exactly what a caller would.
export function CallMe({ locale = "en" }: { locale?: Locale }) {
  const t = translator(locale);
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "calling" | "ringing" | "error">("idle");
  const [error, setError] = useState("");

  async function call(e: React.FormEvent) {
    e.preventDefault();
    setState("calling");
    setError("");
    const res = await fetch("/api/test-call/phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(t(`callMe.error.${ERRORS.includes(body.error) ? body.error : "call_failed"}` as MessageKey));
      setState("error");
      return;
    }
    setState("ringing");
  }

  return (
    <form onSubmit={call} className="flex flex-wrap items-end gap-3">
      <div className="w-56">
        <label htmlFor="call-me" className="block text-sm font-medium text-carbon">{t("callMe.label")}</label>
        <input
          id="call-me"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="(317) 555-0101"
          className="mt-1 w-full rounded-lg border border-neutral-400 bg-white px-3 py-2 text-[15px] focus:border-carbon focus:outline-2 focus:outline-offset-2 focus:outline-teal-600"
        />
      </div>
      <button
        type="submit"
        disabled={state === "calling"}
        className="inline-flex h-10 items-center rounded-full bg-teal-500 px-4 text-sm font-medium text-carbon hover:bg-teal-400 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
      >
        {state === "calling" ? t("callMe.calling") : t("callMe.button")}
      </button>
      {state === "ringing" ? <p role="status" className="w-full text-sm text-teal-800">{t("callMe.ringing")}</p> : null}
      {state === "error" ? <p role="status" className="w-full text-sm text-danger-text">{error}</p> : null}
    </form>
  );
}
