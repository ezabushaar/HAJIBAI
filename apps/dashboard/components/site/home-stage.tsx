"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, OutcomeBadge, type Outcome } from "@/components/site/ui";

// Home page pieces that move (post-launch audit, section 6). One call path per scenario: ring,
// a few lines, the result. It plays once when picked, can be replayed, and is static with reduced
// motion. No audio plays unless the visitor presses play.

let playing: HTMLAudioElement | null = null;

// The hero's play button: a real recorded sample, not a jump to another section.
export function HeroPlay({ src, label, playingLabel, note }: { src: string; label: string; playingLabel: string; note: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const a = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => a.current?.pause(), []);
  function toggle() {
    if (state === "playing" || state === "loading") { a.current?.pause(); setState("idle"); return; }
    playing?.pause();
    const el = a.current ?? new Audio(src);
    a.current = el; playing = el;
    el.onended = () => setState("idle");
    el.onerror = () => setState("error");
    el.currentTime = 0;
    setState("loading");
    el.play().then(() => setState("playing")).catch(() => setState("error"));
  }
  const on = state === "playing";
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={toggle} aria-pressed={on} className="inline-flex min-h-[52px] items-center gap-3 rounded-xl border border-white/30 ps-2 pe-5 text-[17px] font-semibold text-white transition-colors duration-150 hover:border-white/60 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500 text-ink"><Icon name={on ? "pause" : "play"} className="h-4 w-4" /></span>
        {on ? playingLabel : label}
        <span aria-hidden dir="ltr" className={`flex h-5 items-center gap-[3px] ${on ? "hj-wave" : ""}`}>
          {[8, 14, 10, 18, 12].map((h, i) => <span key={i} className="w-[3px] rounded-full bg-teal-400" style={{ height: on ? h : 4 }} />)}
        </span>
      </button>
      <span role="status" className="text-[14px] text-[#B9C9C7]">{state === "error" ? "Sample unavailable." : state === "loading" ? "..." : note}</span>
    </div>
  );
}

type Scene = { key: string; tab: string; biz: string; lines: Array<["hajib" | "caller", string]>; result: { title: string; rows: Array<[string, string]>; outcome: Outcome; label: string; next: string } };

// Hero stage: incoming call, a short exchange, the result card.
export function HeroStage({ scenes, labels }: { scenes: Scene[]; labels: { incoming: string; sample: string; replay: string; result: string; pick: string; hajib: string; caller: string } }) {
  const [i, setI] = useState(0);
  const [step, setStep] = useState(99);
  const [run, setRun] = useState(0);
  // The first view is the whole example, so nothing is hidden before the script runs. The call
  // plays out step by step only when the visitor picks an example or presses Replay.
  useEffect(() => {
    if (run === 0) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setStep(99); return; }
    setStep(0);
    let n = 0;
    const t = setInterval(() => { n += 1; setStep(n); if (n > 6) clearInterval(t); }, 650);
    return () => clearInterval(t);
  }, [i, run]);
  const s = scenes[i];
  const shownLines = Math.max(0, Math.min(s.lines.length, step - 1));
  const showResult = step >= s.lines.length + 2;
  return (
    <figure className="rounded-[22px] border border-[#29434A] bg-ink-2 p-4 shadow-[0_24px_60px_rgba(0,0,0,.35)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label={labels.pick} className="inline-flex rounded-xl bg-ink p-1">
          {scenes.map((x, k) => (
            <button key={x.key} role="tab" type="button" aria-selected={k === i} onClick={() => { setI(k); setRun((r) => r + 1); }} className={`min-h-10 rounded-lg px-3 text-[14px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 ${k === i ? "bg-teal-500 text-ink" : "text-[#B9C9C7] hover:text-white"}`}>{x.tab}</button>
          ))}
        </div>
        <span className="text-[13px] text-[#B9C9C7]">{labels.sample}</span>
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-ink px-4 py-3" aria-hidden={step < 1 ? undefined : true}>
        <span className={`relative flex h-10 w-10 items-center justify-center rounded-full bg-teal-500 text-ink ${step === 0 ? "hj-ring" : ""}`}><Icon name="phone" className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-[13px] text-[#B9C9C7]">{labels.incoming}</p>
          <p className="truncate text-[15px] font-semibold text-white" dir="auto">{s.biz}</p>
        </div>
        <span aria-hidden dir="ltr" className={`ms-auto flex h-6 items-center gap-[3px] ${step >= 1 && step <= s.lines.length + 1 ? "hj-wave" : ""}`}>
          {[8, 16, 11, 20, 13, 9, 15].map((h, k) => <span key={k} className="w-[3px] rounded-full bg-teal-400" style={{ height: step >= 1 ? h : 4 }} />)}
        </span>
      </div>
      <ol className="mt-3 min-h-[150px] space-y-2" aria-live="polite">
        {s.lines.slice(0, step >= 99 ? s.lines.length : shownLines).map(([who, text], k) => (
          <li key={`${s.key}-${k}`} className={`hj-rise flex ${who === "hajib" ? "justify-start" : "justify-end"}`}>
            <p className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-[15px] leading-[1.45] ${who === "hajib" ? "bg-[#183239] text-white" : "bg-white text-ink"}`} dir="auto">
              <span className={`me-1.5 text-[12px] font-semibold ${who === "hajib" ? "text-teal-300" : "text-slate"}`}>{who === "hajib" ? labels.hajib : labels.caller}</span>{text}
            </p>
          </li>
        ))}
      </ol>
      <div className={`mt-3 rounded-2xl bg-white p-4 text-ink transition-opacity duration-300 ${showResult || step >= 99 ? "opacity-100" : "opacity-0"}`}>
        <div className="flex items-center justify-between gap-2"><p className="text-[13px] text-slate">{labels.result}</p><OutcomeBadge kind={s.result.outcome}>{s.result.label}</OutcomeBadge></div>
        <p className="mt-1 text-[18px] font-semibold" dir="auto">{s.result.title}</p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[14px]">{s.result.rows.map(([k, v]) => <div key={k}><dt className="text-slate">{k}</dt><dd className="font-medium" dir="auto">{v}</dd></div>)}</dl>
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-mint px-3 py-2 text-[14px] font-medium text-mint-ink"><Icon name="arrow" className="h-4 w-4 rtl:-scale-x-100" /><span dir="auto">{s.result.next}</span></p>
      </div>
      <button type="button" onClick={() => setRun((r) => r + 1)} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-[#B9C9C7] hover:text-white focus-visible:outline-2 focus-visible:outline-teal-300">
        <Icon name="clock" className="h-4 w-4" />{labels.replay}
      </button>
    </figure>
  );
}

// Section 3: one stage, three jobs. Tabs change the picture on the right.
export function OutcomeStage({ tabs, panels }: { tabs: Array<{ key: string; label: string; title: string; body: string; need?: string; link: ReactNode }>; panels: ReactNode[] }) {
  const [i, setI] = useState(0);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  function onKey(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const rtl = document.documentElement.dir === "rtl";
    const fwd = e.key === "ArrowDown" || (e.key === "ArrowRight") !== rtl;
    const n = (i + (fwd ? 1 : tabs.length - 1)) % tabs.length;
    setI(n); refs.current[n]?.focus();
  }
  const t = tabs[i];
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:items-start">
      <div>
        <div role="tablist" aria-orientation="vertical" className="flex flex-col gap-2" onKeyDown={onKey}>
          {tabs.map((x, k) => (
            <button key={x.key} ref={(el) => { refs.current[k] = el; }} role="tab" id={`tab-${x.key}`} aria-controls={`panel-${x.key}`} aria-selected={k === i} tabIndex={k === i ? 0 : -1} type="button" onClick={() => setI(k)}
              className={`rounded-2xl border p-5 text-start transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${k === i ? "border-ink bg-white" : "border-transparent bg-canvas hover:border-line"}`}>
              <span className="block text-[14px] font-semibold text-teal-800">{x.label}</span>
              <span className="mt-1 block text-[20px] font-semibold leading-snug">{x.title}</span>
              {k === i ? <span className="mt-2 block text-[16px] leading-[1.55] text-slate">{x.body}</span> : null}
              {k === i && x.need ? <span className="mt-2 block text-[14px] text-slate">{x.need}</span> : null}
            </button>
          ))}
        </div>
        <div className="mt-4">{t.link}</div>
      </div>
      <div role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`}>{panels[i]}</div>
    </div>
  );
}
