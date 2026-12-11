"use client";

import { useState } from "react";
import { AiCallButton } from "@/components/ai-call";
import { translator, type Locale } from "@/lib/i18n/messages";

export type CallBackNumber = { value: string; shown: string; label: string; warn?: string; fromMessage: boolean };

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";

// Three ways to call someone back, side by side: from the owner's own phone, from the business
// line in the browser (Team phone), or Hajib calls with the owner's instructions. When the message
// has two numbers (the one they said, the one they rang from), the owner picks which one first.
export function CallBackOptions({ numbers, messageId, locale = "en" }: { numbers: CallBackNumber[]; messageId: string; locale?: Locale }) {
  const t = translator(locale);
  const [picked, setPicked] = useState(numbers.findIndex((n) => !n.warn) >= 0 ? numbers.findIndex((n) => !n.warn) : 0);
  const n = numbers[picked];
  if (!n) return <p className="text-[15px] text-neutral-600">{t("mx.noNumber")}</p>;
  const digits = n.value.replace(/[^\d+]/g, "");
  const shape = "flex flex-col rounded-3xl p-4";
  const card = `${shape} border border-[#e6ecec] bg-white`;
  const action = `mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium ${focus}`;
  return (
    <div className="space-y-4">
      {numbers.length > 1 ? (
        <fieldset>
          <legend className="text-[13px] font-medium uppercase tracking-[0.08em] text-neutral-600">{t("mx.whichNumber")}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {numbers.map((num, i) => (
              <label key={num.value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 ${i === picked ? "border-carbon bg-white" : "border-[#e6ecec] bg-[#f6f9f9]"}`}>
                <input type="radio" name={`num-${messageId}`} checked={i === picked} onChange={() => setPicked(i)} className="mt-1 accent-teal-600" />
                <span className="min-w-0">
                  <span className="block text-sm text-neutral-600">{num.label}</span>
                  <span className="block font-mono text-[15px] tabular-nums" dir="ltr">{num.shown}</span>
                  {num.warn ? <span className="mt-1 block text-xs text-danger-text">{num.warn}</span> : null}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : n.warn ? (
        <p className="rounded-2xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{n.warn}</p>
      ) : null}
      <div className="grid gap-3 lg:grid-cols-3">
        <div className={card}>
          <Glyph d="M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2" />
          <div className="mt-3 font-medium">{t("mx.myPhone")}</div>
          <p className="mb-4 mt-1 text-sm text-neutral-600">{t("mx.myPhoneNote")}</p>
          <a href={`tel:${digits}`} className={`${action} bg-teal-500 text-carbon hover:bg-teal-400`}>{t("mx.call")}</a>
        </div>
        <div className={card}>
          <Glyph d="M5.5 4.5h1M11.5 4.5h1M17.5 4.5h1M5.5 10.5h1M11.5 10.5h1M17.5 10.5h1M5.5 16.5h1M11.5 16.5h1M17.5 16.5h1M11.5 21h1" />
          <div className="mt-3 font-medium">{t("mx.business")}</div>
          <p className="mb-4 mt-1 text-sm text-neutral-600">{t("mx.businessNote")}</p>
          <a href={`/dashboard/dialer?to=${encodeURIComponent(digits)}`} className={`${action} bg-carbon text-white hover:bg-graphite`}>{t("mx.call")}</a>
        </div>
        <div className={`${shape} bg-[#e3f6f1]`}>
          <Glyph d="M5 9v6M9.5 5v14M14.5 8v8M19 10.5v3" />
          <div className="mt-3 font-medium">{t("mx.hajib")}</div>
          <p className="mb-4 mt-1 text-sm text-neutral-700">{t("mx.hajibNote")}</p>
          <div className="mt-auto">
            <AiCallButton
              key={n.value}
              {...(n.fromMessage ? { messageId } : { to: n.value })}
              defaultPurpose="follow_up_message"
              locale={locale}
              buttonLabel={t("mx.hajibButton")}
              buttonClass={`inline-flex h-11 w-full items-center justify-center rounded-full bg-white px-5 text-[15px] font-medium text-carbon hover:bg-neutral-50 ${focus}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eef2f2] text-teal-800">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
    </span>
  );
}
