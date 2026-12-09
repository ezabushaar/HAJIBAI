"use client";

import { useEffect, useRef, useState } from "react";

type Lang = "en" | "ar";
const BARS = 28;

// The hero's one moving thing: press play and hear a real Hajib voice. The bars follow the actual
// sound (an analyser on the audio), so what moves is the voice, not a loop pretending to be one.
export function HearHajib({
  labels,
  defaultLang,
}: {
  labels: { listen: string; pause: string; note: string; en: string; ar: string };
  defaultLang: Lang;
}) {
  const [lang, setLang] = useState<Lang>(defaultLang);
  const [playing, setPlaying] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: BARS }, (_, i) => 0.18 + 0.12 * Math.sin(i / 2.2) ** 2));
  const audio = useRef<HTMLAudioElement | null>(null);
  const ctx = useRef<{ ac: AudioContext; an: AnalyserNode } | null>(null);
  const raf = useRef(0);

  useEffect(() => () => {
    cancelAnimationFrame(raf.current);
    audio.current?.pause();
    void ctx.current?.ac.close();
  }, []);

  function loop() {
    const an = ctx.current?.an;
    if (!an) return;
    const data = new Uint8Array(an.frequencyBinCount);
    an.getByteFrequencyData(data);
    const step = Math.floor(data.length / BARS) || 1;
    setLevels(Array.from({ length: BARS }, (_, i) => {
      // Low, loud frequencies in the middle, fading to the edges, like a voice meter.
      const mirror = Math.floor(Math.abs(i - (BARS - 1) / 2));
      return Math.max(0.12, Math.min(1, (data[mirror * step + 2] ?? 0) / 210));
    }));
    raf.current = requestAnimationFrame(loop);
  }

  async function toggle(next: Lang = lang) {
    if (playing && next === lang) {
      audio.current?.pause();
      return;
    }
    audio.current?.pause();
    const el = new Audio(`/voices/jacqueline-${next}.mp3`);
    el.crossOrigin = "anonymous";
    audio.current = el;
    setLang(next);
    try {
      if (!ctx.current) {
        const ac = new AudioContext();
        const an = ac.createAnalyser();
        an.fftSize = 128;
        an.smoothingTimeConstant = 0.75;
        an.connect(ac.destination);
        ctx.current = { ac, an };
      }
      ctx.current.ac.createMediaElementSource(el).connect(ctx.current.an);
      await ctx.current.ac.resume();
    } catch {
      // Without the analyser the voice still plays; the bars just rest.
    }
    el.onplay = () => {
      setPlaying(true);
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(loop);
    };
    el.onpause = el.onended = () => {
      setPlaying(false);
      cancelAnimationFrame(raf.current);
    };
    await el.play().catch(() => setPlaying(false));
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => toggle()}
          aria-pressed={playing}
          className="group relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-teal-500 text-carbon shadow-[0_8px_24px_-6px_rgba(0,184,156,0.6)] transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-300"
        >
          {playing ? <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-teal-400/40 motion-reduce:hidden" /> : null}
          <svg aria-hidden viewBox="0 0 24 24" className="relative h-6 w-6" fill="currentColor">
            {playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />}
          </svg>
          <span className="sr-only">{playing ? labels.pause : labels.listen}</span>
        </button>
        <div dir="ltr" aria-hidden className="flex h-14 flex-1 items-center gap-[3px]">
          {levels.map((v, i) => (
            <span
              key={i}
              className={`w-full rounded-full transition-[height] duration-75 ${playing ? "bg-teal-400" : "bg-white/25"}`}
              style={{ height: `${Math.round(v * 100)}%` }}
            />
          ))}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm">
        <span className="text-white/60">{labels.note}</span>
        <span role="group" className="flex rounded-full bg-white/10 p-0.5 text-[13px]">
          {(["en", "ar"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => toggle(l)}
              aria-pressed={lang === l}
              lang={l}
              className={`rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-teal-300 ${lang === l ? "bg-white text-carbon" : "text-white/70 hover:text-white"}`}
            >
              {l === "en" ? labels.en : labels.ar}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
