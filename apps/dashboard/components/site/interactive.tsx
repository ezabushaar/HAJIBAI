"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TestCall } from "@/components/test-call";
import { Icon } from "@/components/site/ui";

// Interactive pieces of the public site. No autoplay, one sound at a time, states shown in text,
// and the wave only moves while real audio plays.

let current: HTMLAudioElement | null = null;

// Plays a real recorded voice sample from /public/voices. Label says exactly what it is.
export function SamplePlayer({ src, label, note, dark = false, lang }: { src: string; label: string; note: string; dark?: boolean; lang?: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const a = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => a.current?.pause(), []);
  function toggle() {
    if (state === "playing") { a.current?.pause(); setState("idle"); return; }
    current?.pause();
    const el = a.current ?? new Audio(src);
    a.current = el;
    current = el;
    el.onended = () => setState("idle");
    el.onpause = () => setState((s) => (s === "playing" ? "idle" : s));
    el.onerror = () => setState("error");
    el.currentTime = 0;
    setState("loading");
    el.play().then(() => setState("playing")).catch(() => setState("error"));
  }
  const ring = dark ? "focus-visible:outline-teal-300" : "focus-visible:outline-teal-700";
  return (
    <div className={`flex items-center gap-3 rounded-2xl border p-3 ${dark ? "border-[#29434A] bg-ink-2" : "border-line bg-white"}`}>
      <button type="button" onClick={toggle} aria-pressed={state === "playing"} aria-label={`${state === "playing" ? "Stop" : "Play"}: ${label}`} className={`flex h-11 w-11 flex-none items-center justify-center rounded-full bg-teal-500 text-ink hover:bg-teal-400 focus-visible:outline-2 focus-visible:outline-offset-2 ${ring}`}>
        <Icon name={state === "playing" ? "pause" : "play"} className="h-4 w-4" />
      </button>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[15px] font-semibold ${dark ? "text-white" : "text-ink"}`} lang={lang}>{label}</p>
        <p className={`text-[13px] ${dark ? "text-[#B9C9C7]" : "text-slate"}`} role="status">
          {state === "error" ? "Sample unavailable. Try again." : state === "loading" ? "Loading..." : note}
        </p>
      </div>
      <span aria-hidden dir="ltr" className={`flex h-6 items-center gap-[3px] ${state === "playing" ? "hj-wave" : ""}`}>
        {[10, 18, 12, 22, 14, 8].map((h, i) => <span key={i} className={`w-[3px] rounded-full ${dark ? "bg-teal-400" : "bg-teal-600"}`} style={{ height: h }} />)}
      </span>
    </div>
  );
}

type Line = { who: "hajib" | "caller"; lang: "en" | "ar"; text: string };
type Pair = { key: string; tab: string; lines: Line[]; outcome: { title: string; rows: Array<[string, string]>; status: string } };

// The bilingual moment: a written call that changes language, and the note the owner gets.
export function BilingualShowcase({ pairs, labels }: { pairs: Pair[]; labels: { hajib: string; caller: string; sample: string; note: string } }) {
  const [i, setI] = useState(0);
  const p = pairs[i];
  return (
    <div>
      <div role="tablist" aria-label={labels.sample} className="inline-flex rounded-xl border border-[#29434A] bg-ink-2 p-1">
        {pairs.map((x, k) => (
          <button key={x.key} role="tab" type="button" aria-selected={k === i} onClick={() => setI(k)} className={`min-h-11 rounded-lg px-4 text-[15px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 ${k === i ? "bg-teal-500 text-ink" : "text-[#B9C9C7] hover:text-white"}`}>
            <span dir="auto">{x.tab}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="rounded-[22px] border border-[#29434A] bg-ink-2 p-5 sm:p-6" role="tabpanel">
          <p className="text-[13px] text-[#B9C9C7]">{labels.sample}</p>
          <ol className="mt-4 space-y-3">
            {p.lines.map((l, k) => (
              <li key={k} className={`flex ${l.who === "hajib" ? "justify-start" : "justify-end"}`}>
                <div className={`max-w-[88%] rounded-2xl px-4 py-3 ${l.who === "hajib" ? "bg-[#183239] text-white" : "bg-white text-ink"}`}>
                  <p className={`text-[13px] font-semibold ${l.who === "hajib" ? "text-teal-300" : "text-slate"}`}>{l.who === "hajib" ? labels.hajib : labels.caller} · <span lang={l.lang}>{l.lang === "en" ? "English" : "العربية"}</span></p>
                  <p lang={l.lang} dir={l.lang === "ar" ? "rtl" : "ltr"} className="mt-1 text-[16px] leading-[1.55]">{l.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="self-start rounded-[22px] bg-white p-5 text-ink sm:p-6">
          <p className="text-[13px] text-slate">{labels.note}</p>
          <p className="mt-1 text-[19px] font-semibold" dir="auto">{p.outcome.title}</p>
          <dl className="mt-4 space-y-2 text-[15px]">
            {p.outcome.rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line pb-2">
                <dt className="text-slate">{k}</dt>
                <dd className="text-end font-medium" dir="auto">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-sand-2 px-2 py-1 text-[13px] font-semibold text-sand-ink"><Icon name="note" className="h-3.5 w-3.5" />{p.outcome.status}</p>
        </div>
      </div>
    </div>
  );
}

// Live browser demo with a choice of sample business. Only industries with a real demo are offered.
export function DemoPicker({ options, locale, labels, startHref, initial }: { options: Array<[string, string]>; locale: "en" | "ar"; labels: { pick: string; talk: string; privacy: string; after: string }; startHref: string; initial?: string }) {
  const [demo, setDemo] = useState(options.some(([k]) => k === initial) ? (initial as string) : options[0][0]);
  return (
    <div className="rounded-[22px] border border-line bg-white p-5 sm:p-7">
      <fieldset>
        <legend className="text-[15px] font-semibold">{labels.pick}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {options.map(([k, name]) => (
            <label key={k} className={`inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-[15px] font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 ${demo === k ? "border-ink bg-mint" : "border-line hover:border-ink/40"}`}>
              <input type="radio" name="demo" value={k} checked={demo === k} onChange={() => setDemo(k)} className="sr-only" />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <TestCall key={demo} demo={demo} locale={locale} label={labels.talk} />
        <Link href={startHref} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-teal-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{labels.after}</Link>
      </div>
      <p className="mt-4 text-[14px] leading-relaxed text-slate">{labels.privacy}</p>
    </div>
  );
}

// Pricing helper: nothing is recommended until the visitor picks a range.
export function PricingSelector({ plans, locale, labels }: {
  plans: Array<{ key: string; name: string; price: string; calls: number }>;
  locale: "en" | "ar";
  labels: { ask: string; ranges: readonly string[]; suggested: string; month: string; calls: string; start: string; over: string; overCta: string; overHref: string };
}) {
  const [pick, setPick] = useState<number | null>(null);
  const chosen = pick !== null && pick < plans.length ? plans[pick].key : null;
  const pre = locale === "ar" ? "/ar" : "";
  return (
    <div>
      <fieldset>
        <legend className="text-[17px] font-semibold">{labels.ask}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {labels.ranges.map((r, k) => (
            <label key={r} className={`inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-[15px] font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-700 ${pick === k ? "border-ink bg-mint" : "border-line bg-white hover:border-ink/40"}`}>
              <input type="radio" name="calls" className="sr-only" checked={pick === k} onChange={() => setPick(k)} />
              <span dir="auto">{r}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {pick === plans.length ? (
        <p role="status" className="mt-5 rounded-2xl border border-ink bg-mint p-4 text-[16px]">{labels.over} <a href={labels.overHref} className="font-semibold text-teal-800 underline underline-offset-4">{labels.overCta}</a></p>
      ) : null}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => {
          const on = chosen === p.key;
          return (
            <div key={p.key} className={`flex flex-col rounded-2xl border bg-white p-5 transition-colors duration-200 ${on ? "border-2 border-ink bg-mint" : "border-line"}`}>
              <div className="flex min-h-7 items-center justify-between gap-2">
                <p className="text-[16px] font-semibold">{p.name}</p>
                {on ? <span role="status" className="rounded-md bg-ink px-2 py-0.5 text-[12px] font-semibold text-white">{labels.suggested}</span> : null}
              </div>
              <p className="mt-3"><bdi dir="ltr" className="text-[46px] font-bold leading-none tracking-[-0.03em] tabular-nums">{p.price}</bdi><span className="text-[16px] text-slate"> {labels.month}</span></p>
              <p className="mt-2 text-[17px] font-semibold"><bdi dir="ltr" className="tabular-nums">{p.calls}</bdi> {labels.calls}</p>
              <Link href={`${pre}/signup?plan=${p.key}`} className={`mt-5 inline-flex min-h-11 items-center justify-center rounded-xl text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${on ? "bg-ink text-white hover:bg-ink-2" : "border border-ink/20 hover:border-ink/40"}`}>{labels.start}</Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
