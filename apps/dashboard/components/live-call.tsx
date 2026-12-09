"use client";

import { Room, RoomEvent, Track, type RemoteTrack } from "livekit-client";
import { useEffect, useRef, useState } from "react";

type State = "idle" | "joining" | "listening" | "talking" | "ended" | "error";
const ERRORS: Record<string, string> = {
  off: "Turn on Listen live in Smart features first.",
  ended: "This call has ended.",
  role: "Only owners and admins can take over a call.",
  not_configured: "Live listening is not switched on yet.",
};
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";

// Listen to a call in progress, and step in if needed. Taking over is the owner's choice: the
// receptionist hands the caller over and leaves the call.
export function LiveCall({ callId, canTakeOver }: { callId: string; canTakeOver: boolean }) {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);

  useEffect(() => () => void room.current?.disconnect(), []);

  async function join(mode: "listen" | "takeover") {
    setError("");
    setState("joining");
    try {
      if (mode === "takeover") {
        const ok = await navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => (s.getTracks().forEach((t) => t.stop()), true)).catch(() => false);
        if (!ok) throw new Error("mic");
      }
      const res = await fetch("/api/live", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ call_id: callId, mode }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "failed");
      await room.current?.disconnect();
      const r = new Room();
      room.current = r;
      r.on(RoomEvent.TrackSubscribed, (t: RemoteTrack) => {
        if (t.kind === Track.Kind.Audio) audio.current?.appendChild(t.attach());
      });
      r.on(RoomEvent.Disconnected, () => setState("ended"));
      await r.connect(body.url, body.token);
      await r.startAudio();
      if (mode === "takeover") await r.localParticipant.setMicrophoneEnabled(true);
      setState(mode === "takeover" ? "talking" : "listening");
    } catch (e) {
      const code = e instanceof Error ? e.message : "failed";
      setError(code === "mic" ? "Allow the microphone to take over the call." : ERRORS[code] ?? "Could not join the call. Try again.");
      setState("error");
    }
  }

  async function leave() {
    await room.current?.disconnect();
    room.current = null;
    setState("ended");
  }

  const small = `inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium active:scale-[0.98] ${focus}`;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span ref={audio} hidden />
      {state === "listening" || state === "talking" ? (
        <>
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-teal-800">
            <span aria-hidden className="hj-pulse h-2 w-2 rounded-full bg-teal-500" />
            {state === "talking" ? "You are on the call" : "Listening"}
          </span>
          {state === "listening" && canTakeOver ? (
            <button type="button" onClick={() => join("takeover")} className={`${small} bg-carbon text-white hover:bg-graphite`}>Take over</button>
          ) : null}
          <button type="button" onClick={leave} className={`${small} border border-neutral-200 bg-white hover:bg-neutral-50`}>
            {state === "talking" ? "Hang up" : "Stop listening"}
          </button>
        </>
      ) : state === "ended" ? (
        <span className="text-[13px] text-slate">Call ended for you.</span>
      ) : (
        <>
          <button type="button" disabled={state === "joining"} onClick={() => join("listen")} className={`${small} border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-60`}>
            {state === "joining" ? "Joining..." : "Listen"}
          </button>
          {canTakeOver ? (
            <button type="button" disabled={state === "joining"} onClick={() => join("takeover")} className={`${small} bg-carbon text-white hover:bg-graphite disabled:opacity-60`}>Take over</button>
          ) : null}
        </>
      )}
      {error ? <span role="status" className="w-full text-[13px] text-danger-text">{error}</span> : null}
    </span>
  );
}
