"use client";

import { Room, RoomEvent } from "livekit-client";
import { useEffect, useRef, useState } from "react";

type Line = { id: string; who: "you" | "them"; text: string };

// A small text chat with the business's receptionist. Starts when the visitor sends a first message.
export function WebChat({ chatKey, business }: { chatKey: string; business: string }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [phase, setPhase] = useState<"idle" | "starting" | "on" | "error" | "limit">("idle");
  const room = useRef<Room | null>(null);
  const queue = useRef<string[]>([]);
  const end = useRef<HTMLDivElement | null>(null);

  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [lines]);
  useEffect(() => () => void room.current?.disconnect(), []);

  async function start() {
    setPhase("starting");
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(chatKey)}`, { method: "POST" });
      if (res.status === 429) return setPhase("limit");
      if (!res.ok) throw new Error("unavailable");
      const body = (await res.json()) as { url: string; token: string };
      const r = new Room();
      room.current = r;
      r.registerTextStreamHandler("lk.transcription", async (reader, who) => {
        if (who.identity === r.localParticipant.identity) return;
        const id = reader.info.attributes?.["lk.segment_id"] ?? reader.info.id;
        let text = "";
        for await (const chunk of reader) {
          text += chunk;
          const now = text;
          setLines((prev) => {
            const i = prev.findIndex((l) => l.id === id);
            const line: Line = { id, who: "them", text: now };
            return i === -1 ? [...prev.slice(-60), line] : prev.map((l, j) => (j === i ? line : l));
          });
        }
      });
      r.on(RoomEvent.ParticipantConnected, async (p) => {
        if (!p.isAgent) return;
        for (const q of queue.current.splice(0)) await r.localParticipant.sendText(q, { topic: "lk.chat" });
      });
      r.on(RoomEvent.Disconnected, () => setPhase((ph) => (ph === "on" ? "idle" : ph)));
      await r.connect(body.url, body.token);
      setPhase("on");
      if ([...r.remoteParticipants.values()].some((p) => p.isAgent)) {
        for (const q of queue.current.splice(0)) await r.localParticipant.sendText(q, { topic: "lk.chat" });
      }
    } catch {
      setPhase("error");
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim().slice(0, 1000);
    if (!text) return;
    setDraft("");
    setLines((prev) => [...prev, { id: `me-${Date.now()}`, who: "you", text }]);
    const r = room.current;
    if (r && phase === "on" && [...r.remoteParticipants.values()].some((p) => p.isAgent)) {
      await r.localParticipant.sendText(text, { topic: "lk.chat" });
    } else {
      queue.current.push(text);
      if (phase === "idle" || phase === "error") await start();
    }
  }

  return (
    <main className="flex h-dvh flex-col bg-white text-[15px] text-neutral-900">
      <header className="border-b border-neutral-200 px-4 py-3">
        <p className="font-semibold" dir="auto">{business}</p>
        <p className="text-xs text-neutral-500">AI receptionist · replies in seconds</p>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3" aria-live="polite">
        {lines.length === 0 ? <p className="text-sm text-neutral-500">Ask a question, check hours, book a time or leave a message.</p> : null}
        {lines.map((l) => (
          <p
            key={l.id}
            dir="auto"
            className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 ${l.who === "you" ? "ml-auto bg-neutral-900 text-white" : "bg-neutral-100"}`}
          >
            {l.text}
          </p>
        ))}
        {phase === "starting" ? <p className="text-sm text-neutral-500">Connecting…</p> : null}
        {phase === "error" ? <p className="text-sm text-red-700">The chat could not start. Please try again in a moment.</p> : null}
        {phase === "limit" ? <p className="text-sm text-red-700">Chat is busy right now. Please call us instead.</p> : null}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-neutral-200 p-3">
        <label htmlFor="chat-input" className="sr-only">Message</label>
        <input
          id="chat-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          dir="auto"
          maxLength={1000}
          autoComplete="off"
          placeholder="Type a message"
          className="min-w-0 flex-1 rounded-full border border-neutral-300 px-4 py-2 outline-none focus:border-neutral-900"
        />
        <button type="submit" className="rounded-full bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50" disabled={!draft.trim() || phase === "limit"}>
          Send
        </button>
      </form>
    </main>
  );
}
