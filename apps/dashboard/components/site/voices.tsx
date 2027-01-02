"use client";

import { useState } from "react";
import { SamplePlayer } from "@/components/site/interactive";

// Voice library: the 18 voices a business can choose, each with its real recorded English and
// Arabic sample from public/voices. Metadata from lib/core/voices.ts. No portraits.
export type VoiceRow = { key: string; name: string; primary: "en" | "ar"; accent: string; tone: string; textEn: string; textAr: string };

export function VoiceLibrary({ voices, labels }: { voices: VoiceRow[]; labels: { filter: string; all: string; en: string; ar: string; accent: string; anyAccent: string; none: string; enSample: string; arSample: string; said: string; text: string; count: string } }) {
  const [lang, setLang] = useState<"all" | "en" | "ar">("all");
  const [accent, setAccent] = useState("all");
  const sep = /[\u0600-\u06FF]/.test(labels.all) ? "، " : ", ";
  const accents = Array.from(new Set(voices.filter((v) => lang === "all" || v.primary === lang).map((v) => v.accent)));
  const shown = voices.filter((v) => (lang === "all" || v.primary === lang) && (accent === "all" || v.accent === accent));
  const chip = (on: boolean) => `inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-[15px] font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 ${on ? "border-ink bg-mint" : "border-line bg-white hover:border-ink/40"}`;
  return (
    <div>
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-end sm:justify-between">
        <fieldset>
          <legend className="text-[14px] font-semibold text-slate">{labels.filter}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {([["all", labels.all], ["en", labels.en], ["ar", labels.ar]] as const).map(([k, l]) => (
              <label key={k} className={chip(lang === k)}><input type="radio" name="lang" className="sr-only" checked={lang === k} onChange={() => { setLang(k); setAccent("all"); }} />{l}</label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col text-[14px] font-semibold text-slate">
          {labels.accent}
          <select value={accent} onChange={(e) => setAccent(e.target.value)} className="mt-2 min-h-11 rounded-xl border border-line bg-white px-3 text-[15px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-teal-700">
            <option value="all">{labels.anyAccent}</option>
            {accents.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
      </div>
      <p role="status" className="mt-4 text-[15px] text-slate">{labels.count.replace("{n}", String(shown.length))}</p>
      {shown.length === 0 ? <p className="mt-6 text-[16px]">{labels.none}</p> : null}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((v) => (
          <li key={v.key} className="rounded-2xl border border-line bg-white p-5">
            <p className="text-[19px] font-semibold">{v.name}</p>
            <p className="mt-1 text-[15px] text-slate">{v.accent}{sep}{v.tone}</p>
            <div className="mt-4 space-y-2">
              <SamplePlayer src={`/voices/${v.key}-en.mp3`} label={`${v.name}${sep}${labels.enSample}`} note={labels.said} lang="en" />
              <SamplePlayer src={`/voices/${v.key}-ar.mp3`} label={`${v.name}${sep}${labels.arSample}`} note={labels.said} lang="ar" />
            </div>
            <details className="mt-3 text-[14px] text-slate">
              <summary className="min-h-11 cursor-pointer py-2 font-medium text-teal-800">{labels.text}</summary>
              <p lang="en" dir="ltr">{v.textEn}</p>
              <p lang="ar" dir="rtl" className="mt-1">{v.textAr}</p>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
