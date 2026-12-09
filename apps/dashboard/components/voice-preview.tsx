"use client";

import { useRef, useState } from "react";

// Two small buttons that play a recorded sample of a voice, in English and in Arabic.
// One sample plays at a time across the page.
let playing: HTMLAudioElement | null = null;

export function VoicePreview({ voice, name }: { voice: string; name: string }) {
  const [state, setState] = useState<"idle" | "en" | "ar" | "missing">("idle");
  const audio = useRef<HTMLAudioElement | null>(null);

  function play(lang: "en" | "ar") {
    if (playing) playing.pause();
    if (state === lang) {
      setState("idle");
      return;
    }
    const a = new Audio(`/voices/${voice}-${lang}.mp3`);
    audio.current = a;
    playing = a;
    a.onended = () => setState("idle");
    a.onpause = () => setState((s) => (s === lang ? "idle" : s));
    a.onerror = () => setState("missing");
    setState(lang);
    a.play().catch(() => setState("missing"));
  }

  if (state === "missing") return <span className="text-xs text-slate">Sample not ready yet</span>;
  return (
    <span className="flex gap-2">
      {(["en", "ar"] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={(e) => {
            e.preventDefault();
            play(lang);
          }}
          aria-label={`${state === lang ? "Stop" : "Play"} ${name} in ${lang === "en" ? "English" : "Arabic"}`}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs font-medium hover:border-carbon"
        >
          <span aria-hidden="true">{state === lang ? "■" : "▶"}</span>
          {lang === "en" ? "English" : "عربي"}
        </button>
      ))}
    </span>
  );
}
