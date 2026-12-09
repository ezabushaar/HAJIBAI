"use client";

import { Room, RoomEvent, Track, type RemoteTrack } from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, translator, type Locale } from "@/lib/i18n/messages";
import { createClient } from "@/lib/supabase/client";

type Ring = { id: string; kind: string; from_label: string; from_e164: string | null; created_at: string };
type Alert = { id: string; dialed: "911" | "933"; caller_name: string; location_text: string; placed_at: string };

// Shown on every dashboard page: a 911 alert for the whole team (Kari's Law notification), and an
// incoming call for this person's line, which they answer right here in the browser.
export function PhoneBar({ locale, orgId, userId }: { locale: Locale; orgId: string; userId: string }) {
  const t = translator(locale);
  const [rings, setRings] = useState<Ring[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [onCall, setOnCall] = useState(false);
  const [muted, setMuted] = useState(false);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const tone = useRef<{ stop: () => void } | null>(null);
  const told = useRef(new Set<string>());

  const load = useCallback(async () => {
    const res = await fetch("/api/phone/inbox", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const body = (await res.json()) as { rings: Ring[]; alerts: Alert[] };
    setRings(body.rings);
    setAlerts(body.alerts);
  }, []);

  // Realtime wakes us at once; a slow poll covers a dropped connection.
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 4000);
    const db = createClient();
    const channel = db
      .channel(`phone-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rings" }, () => void load())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "emergency_calls", filter: `organization_id=eq.${orgId}` }, () => void load())
      .subscribe();
    return () => {
      clearInterval(timer);
      void db.removeChannel(channel);
    };
  }, [load, orgId, userId]);

  // Ring tone and a system notification while a call is waiting.
  const ring = rings[0];
  useEffect(() => {
    if (!ring || onCall) {
      tone.current?.stop();
      tone.current = null;
      return;
    }
    if (!told.current.has(ring.id)) {
      told.current.add(ring.id);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(t("phone.incoming"), { body: ring.from_label || (ring.from_e164 ? formatPhone(ring.from_e164) : ""), tag: ring.id });
      }
    }
    if (!tone.current) tone.current = startTone();
  }, [ring, onCall, t]);

  async function answer(r: Ring) {
    tone.current?.stop();
    tone.current = null;
    const res = await fetch("/api/phone/answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ring: r.id }) });
    const body = await res.json().catch(() => ({}));
    setRings((all) => all.filter((x) => x.id !== r.id));
    if (!res.ok) return;
    const lk = new Room();
    room.current = lk;
    lk.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) audio.current?.appendChild(track.attach());
    });
    lk.on(RoomEvent.Disconnected, () => setOnCall(false));
    lk.on(RoomEvent.ParticipantDisconnected, () => {
      if (lk.remoteParticipants.size === 0) void hangUp();
    });
    await lk.connect(body.url, body.token);
    await lk.startAudio();
    await lk.localParticipant.setMicrophoneEnabled(true);
    setOnCall(true);
  }

  async function decline(r: Ring) {
    setRings((all) => all.filter((x) => x.id !== r.id));
    await fetch("/api/phone/decline", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ring: r.id }) });
  }

  async function hangUp() {
    const lk = room.current;
    room.current = null;
    await lk?.disconnect();
    setOnCall(false);
    setMuted(false);
  }

  async function seen(a: Alert) {
    setAlerts((all) => all.filter((x) => x.id !== a.id));
    await createClient().rpc("mark_emergency_seen", { p_org: orgId, p_call: a.id });
  }

  const time = (iso: string) => new Date(iso).toLocaleTimeString(dateLocale(locale), { hour: "numeric", minute: "2-digit" });

  return (
    <>
      <div ref={audio} hidden />
      {alerts.length ? (
        <div className="fixed inset-x-0 top-0 z-[60] space-y-1 p-2" role="alert" aria-live="assertive">
          {alerts.map((a) => (
            <div key={a.id} className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 rounded-xl bg-red-700 px-4 py-3 text-white shadow-lg">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{t(a.dialed === "933" ? "phone.alertTest" : "phone.alert", { name: a.caller_name || "?", time: time(a.placed_at) })}</p>
                {a.location_text ? <p className="text-sm text-white/90">{t("phone.alertLocation", { location: a.location_text })}</p> : null}
              </div>
              <button type="button" onClick={() => void seen(a)} className="h-9 rounded-full bg-white px-4 text-sm font-medium text-red-800">{t("phone.alertSeen")}</button>
            </div>
          ))}
        </div>
      ) : null}

      {(ring && !onCall) || onCall ? (
        <div className="hj-pop fixed bottom-20 end-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl bg-carbon p-4 text-white shadow-2xl md:bottom-6" role="dialog" aria-live="assertive" aria-label={t("phone.incoming")}>
          {onCall ? (
            <>
              <p className="flex items-center gap-2 font-semibold"><span aria-hidden className="hj-pulse h-2 w-2 rounded-full bg-teal-400" />{t("phone.onCall")}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => void hangUp()} className="h-10 flex-1 rounded-full bg-red-600 text-sm font-medium">{t("dialer.hangUp")}</button>
                <button
                  type="button"
                  aria-pressed={muted}
                  onClick={async () => {
                    await room.current?.localParticipant.setMicrophoneEnabled(muted);
                    setMuted(!muted);
                  }}
                  className="h-10 flex-1 rounded-full bg-white/15 text-sm font-medium"
                >
                  {muted ? t("dialer.unmute") : t("dialer.mute")}
                </button>
              </div>
            </>
          ) : ring ? (
            <>
              <p className="text-xs text-white/60">{t("phone.incoming")}</p>
              <p className="mt-1 text-lg font-semibold" dir="auto">
                {t("phone.incomingFrom", { name: ring.from_label || (ring.from_e164 ? formatPhone(ring.from_e164) : "?") })}
              </p>
              {ring.from_e164 && ring.from_label ? <p className="text-sm text-white/70" dir="ltr">{formatPhone(ring.from_e164)}</p> : null}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => void answer(ring)} className="h-11 flex-1 rounded-full bg-teal-500 text-sm font-semibold text-carbon">{t("phone.answer")}</button>
                <button type="button" onClick={() => void decline(ring)} className="h-11 flex-1 rounded-full bg-white/15 text-sm font-medium">{t("phone.decline")}</button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

// A soft two-beat ring made in the browser, so there is no sound file to load. Browsers allow it
// once the person has interacted with the page; otherwise it stays silent and the card still shows.
function startTone(): { stop: () => void } {
  try {
    const ctx = new AudioContext();
    let stopped = false;
    const beat = () => {
      if (stopped) return;
      for (const at of [0, 0.25]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 480;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.2);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + at);
        o.stop(ctx.currentTime + at + 0.22);
      }
    };
    beat();
    const timer = setInterval(beat, 2000);
    return {
      stop: () => {
        stopped = true;
        clearInterval(timer);
        void ctx.close();
      },
    };
  } catch {
    return { stop: () => undefined };
  }
}
