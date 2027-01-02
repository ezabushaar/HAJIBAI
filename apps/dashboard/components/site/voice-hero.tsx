"use client";

import { useEffect, useRef, useState } from "react";

// The home page's voice moment (landing rethink, Jan 2027): a real recorded voice sample drawn as
// its own waveform. Pressing play fills the wave and lights up the words as they are spoken. The
// waveform comes from the audio file itself (lib/site/waveforms.json); word timing is spread over
// the spoken part of the file, so it is close, not exact. Nothing plays until the visitor presses.

export type VoiceSample = { key: string; lang: "en" | "ar"; tab: string; voice: string; src: string; peaks: number[]; seconds: number; text: string };

export function VoiceHero({ samples, labels }: { samples: VoiceSample[]; labels: { play: string; stop: string; choose: string; transcript: string; recorded: string; error: string } }) {
  const [i, setI] = useState(0);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const [t, setT] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const raf = useRef(0);
  const s = samples[i];

  useEffect(() => () => { audio.current?.pause(); cancelAnimationFrame(raf.current); }, []);

  function stop() {
    audio.current?.pause();
    cancelAnimationFrame(raf.current);
    setState("idle");
  }
  function pick(k: number) {
    stop(); setT(0); setI(k);
    audio.current = null;
  }
  function toggle() {
    if (state === "playing" || state === "loading") { stop(); return; }
    const el = audio.current ?? new Audio(s.src);
    audio.current = el;
    el.currentTime = 0; setT(0);
    el.onended = () => { cancelAnimationFrame(raf.current); setT(1); setState("idle"); };
    el.onerror = () => setState("error");
    setState("loading");
    el.play().then(() => {
      setState("playing");
      const tick = () => { if (el.duration) setT(Math.min(1, el.currentTime / el.duration)); raf.current = requestAnimationFrame(tick); };
      raf.current = requestAnimationFrame(tick);
    }).catch(() => setState("error"));
  }

  // Words light up across the voiced part of the clip.
  const voiced = s.peaks.map((p) => p > 0.08);
  const first = voiced.indexOf(true) / s.peaks.length;
  const last = (s.peaks.length - [...voiced].reverse().indexOf(true)) / s.peaks.length;
  const words = s.text.split(" ");
  const total = words.reduce((n, w) => n + w.length + 1, 0);
  let acc = 0;
  const starts = words.map((w) => { const at = first + (acc / total) * (last - first); acc += w.length + 1; return at; });
  const on = state === "playing" || state === "loading";
  const secs = Math.round(s.seconds);
  const shown = Math.round(t * s.seconds);

  return (
    <div>
      <div role="group" aria-label={labels.choose} className="flex gap-2">
        {samples.map((x, k) => (
          <button key={x.key} type="button" aria-pressed={k === i} onClick={() => pick(k)} lang={x.lang}
            className={`min-h-11 rounded-full px-4 text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 ${k === i ? "bg-white text-ink" : "text-[#B9C9C7] hover:text-white"}`}>
            {x.tab}
          </button>
        ))}
      </div>
      <div className="mt-6 flex items-center gap-5 sm:gap-7">
        <button type="button" onClick={toggle} aria-pressed={on} aria-label={`${on ? labels.stop : labels.play}: ${s.voice}`}
          className="group relative flex h-[76px] w-[76px] flex-none items-center justify-center rounded-full bg-teal-500 text-ink transition-transform duration-150 ease-out hover:bg-teal-400 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-300 sm:h-[92px] sm:w-[92px]">
          {on ? (
            <svg aria-hidden viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg aria-hidden viewBox="0 0 24 24" className="ms-1 h-8 w-8" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>
          )}
        </button>
        <div className="min-w-0 flex-1">
          <svg aria-hidden viewBox={`0 0 ${s.peaks.length * 6} 64`} preserveAspectRatio="none" className="h-16 w-full sm:h-20" style={{ direction: "ltr" }}>
            {s.peaks.map((p, k) => {
              const h = Math.max(4, p * 60);
              const lit = k / s.peaks.length < t;
              return <rect key={k} x={k * 6} y={32 - h / 2} width={3.6} height={h} rx={1.6} className={lit ? "fill-teal-400" : "fill-[#29434A]"} />;
            })}
          </svg>
          <div className="mt-2 flex justify-between text-[13px] tabular-nums text-[#B9C9C7]" dir="ltr">
            <span>0:{String(shown).padStart(2, "0")}</span>
            <span role="status">{state === "error" ? labels.error : labels.recorded}</span>
            <span>0:{String(secs).padStart(2, "0")}</span>
          </div>
        </div>
      </div>
      <p className="mt-6 text-[13px] font-medium text-[#B9C9C7]">{labels.transcript}, {s.voice}</p>
      <p lang={s.lang} dir={s.lang === "ar" ? "rtl" : "ltr"} className={`mt-2 text-[22px] leading-[1.45] sm:text-[26px] ${s.lang === "ar" ? "font-display-ar" : "tracking-[-0.01em]"}`}>
        {words.map((w, k) => (
          <span key={k} className={`transition-colors duration-150 ${t === 0 || starts[k] <= t ? "text-white" : "text-[#5B7A7E]"}`}>{w}{k < words.length - 1 ? " " : ""}</span>
        ))}
      </p>
    </div>
  );
}
