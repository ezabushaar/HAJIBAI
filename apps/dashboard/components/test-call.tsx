"use client";

import { ConnectionState, Room, RoomEvent, Track, type Participant, type RemoteTrack } from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { translator, type Locale } from "@/lib/i18n/messages";

type Phase = "idle" | "starting" | "on" | "ended" | "error";
type Line = { id: string; who: "you" | "receptionist"; text: string };

// Error codes from /api/test-call, plus "mic" when the browser gives no microphone.
const ERROR_CODES = ["not_configured", "signed_out", "no_greeting", "limit", "voice_unavailable", "mic"] as const;
type ErrorCode = (typeof ERROR_CODES)[number];
const errorKey = (code: string) =>
  `testCall.error.${(ERROR_CODES as readonly string[]).includes(code) ? (code as ErrorCode) : "voice_unavailable"}` as const;

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500";

// Talk to your own receptionist in the browser, before or after it goes live. It hears the
// current settings, approved or not. Test calls are not logged and do not count toward the trial.
export function TestCall({
  tone = "light",
  label,
  locale = "en",
  demo,
}: {
  tone?: "light" | "dark";
  label?: string;
  locale?: Locale;
  // A public demo on the website: talks to a made-up business for this industry, no sign-in.
  demo?: string;
}) {
  const t = translator(locale);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [state, setState] = useState("connecting");
  const [muted, setMuted] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [limit, setLimit] = useState(300);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const endBtn = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLOListElement>(null);

  const stop = useCallback(async () => {
    const r = room.current;
    room.current = null;
    if (r) await r.disconnect();
    setPhase((p) => (p === "error" ? p : "ended"));
  }, []);

  useEffect(() => () => void room.current?.disconnect(), []);
  useEffect(() => {
    if (phase !== "on") return;
    endBtn.current?.focus();
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    if (phase === "on" && seconds >= limit) void stop();
  }, [seconds, limit, phase, stop]);
  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lines]);

  async function start() {
    setPhase("starting");
    setError("");
    setLines([]);
    setSeconds(0);
    setState("connecting");
    try {
      // Ask for the microphone first, inside the tap, so phones allow it.
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
      if (!probe) throw new Error("mic");
      probe.getTracks().forEach((t) => t.stop());

      const res = demo
        ? await fetch("/api/demo-call", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ industry: demo, language: locale }) })
        : await fetch("/api/test-call", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "voice_unavailable");
      setLimit((body.minutes ?? 5) * 60);

      const r = new Room({ adaptiveStream: true, dynacast: true });
      room.current = r;
      r.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio) audio.current?.appendChild(track.attach());
      });
      r.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => track.detach().forEach((el) => el.remove()));
      r.on(RoomEvent.ParticipantAttributesChanged, (changed: Record<string, string>, p: Participant) => {
        if (p.isAgent && changed["lk.agent.state"]) setState(changed["lk.agent.state"]);
      });
      r.on(RoomEvent.ParticipantDisconnected, (p: Participant) => {
        if (p.isAgent) void stop();
      });
      r.on(RoomEvent.Disconnected, () => setPhase((ph) => (ph === "on" || ph === "starting" ? "ended" : ph)));
      r.registerTextStreamHandler("lk.transcription", async (reader, who) => {
        const id = reader.info.attributes?.["lk.segment_id"] ?? reader.info.id;
        const mine = who.identity === r.localParticipant.identity;
        let text = "";
        for await (const chunk of reader) {
          text += chunk;
          const now = text;
          setLines((prev) => {
            const i = prev.findIndex((l) => l.id === id);
            const line: Line = { id, who: mine ? "you" : "receptionist", text: now };
            return i === -1 ? [...prev.slice(-30), line] : prev.map((l, j) => (j === i ? line : l));
          });
        }
      });
      await r.connect(body.url, body.token);
      await r.startAudio();
      await r.localParticipant.setMicrophoneEnabled(true);
      if (r.state !== ConnectionState.Connected) throw new Error("voice_unavailable");
      setPhase("on");
    } catch (e) {
      const code = e instanceof Error ? e.message : "voice_unavailable";
      setError(t(errorKey(code)));
      setPhase("error");
      await room.current?.disconnect();
      room.current = null;
    }
  }

  async function toggleMute() {
    const r = room.current;
    if (!r) return;
    await r.localParticipant.setMicrophoneEnabled(muted);
    setMuted(!muted);
  }

  const open = phase === "starting" || phase === "on";
  const trigger =
    tone === "dark"
      ? `inline-flex h-10 items-center gap-2 rounded-full bg-teal-500 px-4 text-sm font-semibold text-carbon hover:bg-teal-400 active:scale-[0.98] ${focus}`
      : `inline-flex h-10 items-center gap-2 rounded-full bg-teal-500 px-4 text-sm font-medium text-carbon hover:bg-teal-400 active:scale-[0.98] ${focus}`;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const speaking = state === "speaking";

  return (
    <>
      <button type="button" onClick={start} disabled={open} className={`${trigger} disabled:opacity-60`}>
        <Mic />
        {phase === "starting" ? t("testCall.connecting") : label ?? t("testCall.talkNow")}
      </button>
      {phase === "error" || phase === "ended" ? (
        <p role="status" className={`mt-2 w-full text-sm ${tone === "dark" ? "text-white/80" : "text-neutral-600"}`}>
          {phase === "error" ? error : t("testCall.ended")}
        </p>
      ) : null}
      <div ref={audio} hidden />

      {open ? (
        <div className="hj-fade fixed inset-0 z-[70] flex items-end justify-center bg-carbon/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={t("testCall.title")}>
          <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-carbon text-white shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between px-6 pt-5 text-sm text-white/70">
              <span className="flex items-center gap-2">
                <span aria-hidden className={`h-2 w-2 rounded-full ${phase === "on" ? "hj-pulse bg-teal-400" : "bg-white/40"}`} />
                {t("testCall.title")}
              </span>
              <span dir="ltr" className="font-mono tabular-nums" aria-label={t("testCall.time")}>{clock} / {Math.floor(limit / 60)}:00</span>
            </div>

            <div className="flex flex-col items-center px-6 pb-4 pt-8">
              <div aria-hidden className="relative flex h-36 w-36 items-center justify-center">
                <span className={`absolute inset-0 rounded-full bg-teal-500/15 transition-transform duration-500 ${speaking ? "scale-110" : "scale-90"}`} />
                <span className={`absolute inset-5 rounded-full bg-teal-500/25 transition-transform duration-500 ${speaking ? "scale-105" : "scale-95"}`} />
                <span dir="ltr" className="relative flex h-20 w-20 items-center justify-center gap-[3px] rounded-full bg-teal-500">
                  {[10, 18, 26, 18, 10].map((h, i) => (
                    <span key={i} className={`w-[4px] rounded-full bg-carbon ${speaking ? "hj-voice-bar" : ""}`} style={{ height: `${speaking ? h : 6}px`, animationDelay: `${i * -0.2}s` }} />
                  ))}
                </span>
              </div>
              <p role="status" className="mt-5 text-lg font-semibold">
                {phase === "starting" || state === "connecting" || state === "initializing"
                  ? t("testCall.calling")
                  : speaking
                    ? t("testCall.talking")
                    : state === "thinking"
                      ? t("testCall.thinking")
                      : muted
                        ? t("testCall.muted")
                        : t("testCall.listening")}
              </p>
              <p className="mt-1 text-center text-sm text-white/60">{t("testCall.hint")}</p>
            </div>

            <ol ref={log} aria-label={t("testCall.said")} aria-live="polite" className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 pb-2">
              {lines.map((l) => (
                <li key={l.id} className={`flex ${l.who === "you" ? "justify-end" : "justify-start"}`}>
                  <p dir="auto" className={`max-w-[85%] px-3.5 py-2 text-sm leading-relaxed ${l.who === "you" ? "rounded-2xl rounded-se-md bg-white text-carbon" : "rounded-2xl rounded-ss-md bg-white/10"}`}>
                    {l.text}
                  </p>
                </li>
              ))}
            </ol>

            <div className="flex items-center justify-center gap-5 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
              <button
                type="button"
                onClick={toggleMute}
                disabled={phase !== "on"}
                aria-pressed={muted}
                className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors disabled:opacity-40 ${muted ? "bg-white text-carbon" : "bg-white/10 hover:bg-white/20"} ${focus}`}
              >
                <Mic off={muted} />
                <span className="sr-only">{muted ? t("testCall.unmute") : t("testCall.mute")}</span>
              </button>
              <button
                ref={endBtn}
                type="button"
                onClick={stop}
                className={`flex h-14 items-center gap-2 rounded-full bg-danger px-6 font-semibold text-white hover:bg-danger-text active:scale-[0.98] ${focus}`}
              >
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 rotate-[135deg]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
                </svg>
                {t("testCall.end")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Mic({ off }: { off?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM5 11a7 7 0 0 0 14 0M12 18v3" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}
