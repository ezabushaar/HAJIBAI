"use client";

import { Room, RoomEvent, Track, type Participant, type RemoteTrack } from "livekit-client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeNumber, phaseFromSipStatus, type CallPhase } from "@/lib/core/outbound";
import { formatPhone } from "@/lib/core/phone";
import { emergencyNumber, extensionNumber } from "@/lib/core/phone-system";
import { translator, type Locale } from "@/lib/i18n/messages";
import { btn, btnQuiet, btnSmall, input, label } from "@/components/ui";

type Phase = "idle" | "starting" | CallPhase;
type Contact = { e164: string; name: string };

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"] as const;
// DTMF event codes (RFC 4733): digits are themselves, * is 10 and # is 11.
const dtmfCode = (d: string) => (d === "*" ? 10 : d === "#" ? 11 : Number(d));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// The team dialer. The browser joins a private room on the server's pass; the server rings the
// number into that room from the business number. Ringing and answering are read from the phone
// participant's sip.callStatus attribute. Nothing here chooses the caller ID.
// The team phone uses the same dialer: an extension rings a colleague, 911 always goes through, and
// the person picks which number customers see. Which numbers are allowed is decided on the server.
type CallerIds = { company: string | null; direct: string | null; preferred: "company" | "direct" };
const FAR_END = ["callee-", "psap-", "cell-", "line-"];

export function Dialer({
  locale = "en",
  contacts,
  initialTo = "",
  callerIds,
  dialRef,
}: {
  locale?: Locale;
  contacts: Contact[];
  initialTo?: string;
  callerIds?: CallerIds;
  // Lets the team list start a call ("Call Sara").
  dialRef?: React.MutableRefObject<((to: string) => void) | null>;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [number, setNumber] = useState(initialTo);
  const [phase, setPhase] = useState<Phase>("idle");
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [keypad, setKeypad] = useState(false);
  const room = useRef<Room | null>(null);
  const roomName = useRef<string>("");
  const answered = useRef(false);
  const talkSeconds = useRef(0);
  const ending = useRef(false);
  const audio = useRef<HTMLDivElement>(null);
  const [callerId, setCallerId] = useState<"company" | "direct">(callerIds?.preferred ?? "company");
  const [emergency, setEmergency] = useState<{ dialed: string; location: string } | null>(null);
  const [callLabel, setCallLabel] = useState("");
  const kind = useRef<"outside" | "other">("outside");

  const finish = useCallback(
    async (outcome: "connected" | "no_answer" | "failed") => {
      if (ending.current || !roomName.current) return;
      ending.current = true;
      const name = roomName.current;
      const spoken = talkSeconds.current;
      try {
        if (kind.current === "outside") await fetch("/api/outbound/hangup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ room: name, outcome, seconds: spoken }),
        });
      } catch {
        // The room closes by itself when it empties; the record stays without a length.
      }
      const r = room.current;
      room.current = null;
      roomName.current = "";
      await r?.disconnect();
      setPhase("ended");
      setNote({ tone: "ok", text: outcome === "connected" ? t("dialer.ended", { time: clock(spoken) }) : t("dialer.noAnswer") });
      router.refresh();
    },
    [router, t],
  );

  useEffect(() => {
    if (dialRef) dialRef.current = (to: string) => void call(to);
  });

  // Closing the tab still ends the call.
  useEffect(() => {
    const leave = () => {
      if (!roomName.current || ending.current || kind.current !== "outside") return;
      navigator.sendBeacon(
        "/api/outbound/hangup",
        new Blob([JSON.stringify({ room: roomName.current, outcome: answered.current ? "connected" : "no_answer", seconds: talkSeconds.current })], { type: "application/json" }),
      );
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      void room.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (phase !== "connected") return;
    const timer = setInterval(() => {
      talkSeconds.current += 1;
      setSeconds(talkSeconds.current);
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  function follow(p: Participant) {
    if (!FAR_END.some((x) => p.identity.startsWith(x))) return;
    // A colleague answering in the browser has no phone status: joining is answering.
    const next = p.identity.startsWith("line-") ? "connected" : phaseFromSipStatus(p.attributes["sip.callStatus"]);
    if (next === "connected") answered.current = true;
    if (next === "ended") void finish(answered.current ? "connected" : "no_answer");
    else if (next) setPhase(next);
  }

  async function call(typed = number) {
    const sos = emergencyNumber(typed);
    const ext = extensionNumber(typed);
    const to = sos ?? (ext && !normalizeNumber(typed) ? ext : normalizeNumber(typed));
    setNote(null);
    setEmergency(null);
    if (typed !== number) setNumber(typed);
    if (!to) {
      setNote({ tone: "bad", text: t("outbound.error.invalid_number") });
      return;
    }
    setPhase("starting");
    setSeconds(0);
    talkSeconds.current = 0;
    answered.current = false;
    ending.current = false;
    try {
      // Ask for the microphone first, inside the tap, so phones allow it.
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
      if (!probe) throw new Error("mic");
      probe.getTracks().forEach((track) => track.stop());

      const res = await fetch("/api/phone/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, callerId }),
      });
      const body = await res.json().catch(() => ({}));
      if (body.status === "emergency_unavailable" || body.error === "emergency_failed") {
        setPhase("idle");
        setNote({ tone: "bad", text: t("phone.emergency.unavailable") });
        return;
      }
      // Say exactly which 911 step is missing (no line, no place picked...), not a general "waiting".
      if (body.error === "e911_not_ready" && typeof body.reason === "string" && t.maybe(`phone.notReady.${body.reason}`)) {
        setPhase("idle");
        setNote({ tone: "bad", text: t.maybe(`phone.notReady.${body.reason}`)! });
        return;
      }
      if (!res.ok) throw new Error(body.error || "voice_unavailable");
      kind.current = body.emergency || body.internal ? "other" : "outside";
      if (body.emergency) setEmergency({ dialed: body.emergency, location: body.location ?? "" });
      setCallLabel(body.internal ? t("phone.internal", { name: body.to }) : "");
      if (body.status === "not_attempted") {
        setPhase("idle");
        setNote({ tone: "bad", text: t("dialer.notDialed") });
        router.refresh();
        return;
      }
      roomName.current = body.room;
      const r = new Room({ adaptiveStream: true, dynacast: true });
      room.current = r;
      r.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Audio) audio.current?.appendChild(track.attach());
      });
      r.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => track.detach().forEach((el) => el.remove()));
      r.on(RoomEvent.ParticipantConnected, follow);
      r.on(RoomEvent.ParticipantAttributesChanged, (_changed: Record<string, string>, p: Participant) => follow(p));
      r.on(RoomEvent.ParticipantDisconnected, (p: Participant) => {
        if (FAR_END.some((x) => p.identity.startsWith(x))) void finish(answered.current ? "connected" : "no_answer");
      });
      r.on(RoomEvent.Disconnected, () => void finish(answered.current ? "connected" : "no_answer"));
      setPhase(body.internal ? "ringing" : "dialing");
      await r.connect(body.url, body.token);
      await r.startAudio();
      await r.localParticipant.setMicrophoneEnabled(true);
      r.remoteParticipants.forEach((p) => follow(p));
    } catch (e) {
      const code = e instanceof Error ? e.message : "voice_unavailable";
      setNote({ tone: "bad", text: t.maybe(`outbound.error.${code}`) ?? t("outbound.error.voice_unavailable") });
      if (roomName.current) await finish("failed");
      setPhase("idle");
    }
  }

  async function toggleMute() {
    const r = room.current;
    if (!r) return;
    await r.localParticipant.setMicrophoneEnabled(muted);
    setMuted(!muted);
  }

  function press(d: string) {
    if (phase === "connected" && room.current) {
      void room.current.localParticipant.publishDtmf(dtmfCode(d), d);
      return;
    }
    if (number.length < 20) setNumber(number + d);
  }

  const live = phase === "starting" || phase === "dialing" || phase === "ringing" || phase === "connected";
  const status =
    phase === "starting" ? t("dialer.calling") : phase === "dialing" || phase === "ringing" || phase === "connected" || phase === "ended" ? t(`dialer.phase.${phase}`) : "";
  const showPad = !live || keypad;

  return (
    <div className="max-w-sm">
      <div ref={audio} hidden />
      {!live ? (
        <>
          <label htmlFor="dial-number" className={label}>{t("dialer.number")}</label>
          <input
            id="dial-number"
            type="tel"
            inputMode="tel"
            dir="ltr"
            autoComplete="off"
            maxLength={24}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder={t("dialer.placeholder")}
            className={`${input} mt-1 font-mono text-lg tabular-nums placeholder:font-sans placeholder:text-base`}
          />
          {callerIds?.direct && callerIds.company ? (
            <div className="mt-3">
              <label htmlFor="dial-from" className={label}>{t("phone.callerId")}</label>
              <select id="dial-from" value={callerId} onChange={(e) => setCallerId(e.target.value as "company" | "direct")} className={`${input} mt-1`}>
                <option value="company">{t("phone.callerCompany", { number: formatPhone(callerIds.company) })}</option>
                <option value="direct">{t("phone.callerDirect", { number: formatPhone(callerIds.direct) })}</option>
              </select>
            </div>
          ) : null}
          {contacts.length ? (
            <div className="mt-3">
              <label htmlFor="dial-pick" className={label}>{t("dialer.pick")}</label>
              <select id="dial-pick" value="" onChange={(e) => e.target.value && setNumber(e.target.value)} className={`${input} mt-1`}>
                <option value="">{t("dialer.pickNone")}</option>
                {contacts.map((c) => (
                  <option key={c.e164} value={c.e164}>{c.name ? `${c.name} (${formatPhone(c.e164)})` : formatPhone(c.e164)}</option>
                ))}
              </select>
            </div>
          ) : null}
        </>
      ) : (
        <div className={`rounded-2xl px-5 py-6 text-center text-white ${emergency ? "bg-red-700" : "bg-carbon"}`} role="status" aria-live="assertive">
          {emergency ? (
            <>
              <div className="text-2xl font-bold">{t(emergency.dialed === "933" ? "phone.emergency.test" : "phone.emergency.calling")}</div>
              <p className="mt-2 text-sm">{emergency.location ? t("phone.emergency.say", { location: emergency.location }) : t("phone.emergency.noLocation")}</p>
            </>
          ) : callLabel ? (
            <div className="text-lg font-semibold" dir="auto">{callLabel}</div>
          ) : (
            <div className="font-mono text-xl tabular-nums" dir="ltr">{formatPhone(normalizeNumber(number) ?? number)}</div>
          )}
          <div className="mt-1 flex items-center justify-center gap-2 text-sm text-white/75">
            <span aria-hidden className={`h-2 w-2 rounded-full ${phase === "connected" ? "hj-pulse bg-teal-400" : "bg-white/40"}`} />
            {status}
          </div>
          <div className="mt-2 font-mono text-sm tabular-nums text-white/70" dir="ltr" aria-label={t("dialer.time")}>{clock(seconds)}</div>
        </div>
      )}

      {showPad ? (
        <div className="mt-4 grid grid-cols-3 gap-2" dir="ltr">
          {KEYS.map((d) => (
            <button key={d} type="button" onClick={() => press(d)} className={`${btnQuiet} h-12 font-mono text-lg`}>
              {d}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {!live ? (
          <>
            <button type="button" onClick={() => void call()} className={btn} disabled={!number.trim()}>
              {t("dialer.call")}
            </button>
            <button type="button" onClick={() => setNumber(number.slice(0, -1))} className={`${btnSmall} h-10`} aria-label={t("dialer.delete")}>
              <span aria-hidden>&#x232B;</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => void finish(answered.current ? "connected" : "no_answer")} className="inline-flex h-10 items-center rounded-full bg-danger-text px-4 text-sm font-medium text-white hover:bg-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
              {t("dialer.hangUp")}
            </button>
            <button type="button" onClick={toggleMute} className={`${btnSmall} h-10`} aria-pressed={muted} disabled={phase === "starting"}>
              {muted ? t("dialer.unmute") : t("dialer.mute")}
            </button>
            {phase === "connected" ? (
              <button type="button" onClick={() => setKeypad(!keypad)} className={`${btnSmall} h-10`} aria-expanded={keypad}>
                {keypad ? t("dialer.hideKeypad") : t("dialer.keypad")}
              </button>
            ) : null}
          </>
        )}
      </div>
      {note ? (
        <p role="status" className={`mt-3 text-sm ${note.tone === "ok" ? "text-neutral-700" : "text-danger-text"}`}>{note.text}</p>
      ) : null}
    </div>
  );
}
