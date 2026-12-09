"use client";

import { useRef, useState } from "react";
import { translator, type Locale } from "@/lib/i18n/messages";

// Two small buttons that play a recorded sample of a voice, in English and in Arabic.
// One sample plays at a time across the page.
let playing: HTMLAudioElement | null = null;

export function VoicePreview({ voice, name, locale = "en" }: { voice: string; name: string; locale?: Locale }) {
  const t = translator(locale);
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

  if (state === "missing") return <span className="text-xs text-slate">{t("voicePreview.missing")}</span>;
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
          aria-label={t(state === lang ? "voicePreview.stop" : "voicePreview.play", {
            name,
            language: t(lang === "en" ? "voicePreview.english" : "voicePreview.arabic"),
          })}
          className="inline-flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs font-medium hover:border-carbon"
        >
          <span aria-hidden="true">{state === lang ? "■" : "▶"}</span>
          <span lang={lang}>{lang === "en" ? "English" : "عربي"}</span>
        </button>
      ))}
    </span>
  );
}
