"use client";

import { useEffect, useRef, useState } from "react";
import { TestCall } from "@/components/test-call";
import { Icon } from "@/components/site/ui";

// Hero "Hear Hajib" button: plays a real recorded voice sample. No autoplay.
let current: HTMLAudioElement | null = null;
export function HearButton({ src, label, stop }: { src: string; label: string; stop: string }) {
  const [on, setOn] = useState(false);
  const a = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => a.current?.pause(), []);
  function toggle() {
    if (on) { a.current?.pause(); setOn(false); return; }
    current?.pause();
    const el = a.current ?? new Audio(src);
    a.current = el; current = el;
    el.currentTime = 0;
    el.onended = () => setOn(false);
    el.play().then(() => setOn(true)).catch(() => setOn(false));
  }
  return (
    <button type="button" onClick={toggle} aria-pressed={on} className="inline-flex min-h-[52px] items-center gap-3 rounded-xl border border-ink/15 bg-white ps-2 pe-5 text-[17px] font-semibold text-ink shadow-sm transition-colors duration-150 hover:border-ink/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white"><Icon name={on ? "pause" : "play"} className="h-4 w-4" /></span>
      {on ? stop : label}
      <span aria-hidden dir="ltr" className={`flex h-5 items-center gap-[3px] ${on ? "hj-wave" : ""}`}>
        {[6, 12, 8, 16, 10].map((h, i) => <span key={i} className="w-[3px] rounded-full bg-teal-600" style={{ height: on ? h : 4 }} />)}
      </span>
    </button>
  );
}

type Demo = { key: string; icon: string; name: string; photo: string; biz: string; asks: string[] };

// Pick a business, see the kind of calls, and talk to it live in the browser.
export function DemoTabs({ demos, locale, labels }: { demos: Demo[]; locale: "en" | "ar"; labels: { talk: string; tryAsking: string; note: string; illustration: string } }) {
  const [i, setI] = useState(0);
  const d = demos[i];
  return (
    <div className="overflow-hidden rounded-[28px] bg-ink text-white">
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-white/10 p-3 [scrollbar-width:none]">
        {demos.map((x, k) => (
          <button key={x.key} role="tab" type="button" aria-selected={k === i} onClick={() => setI(k)}
            className={`inline-flex min-h-11 flex-none items-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 ${k === i ? "bg-white text-ink" : "text-[#B9C9C7] hover:bg-white/5 hover:text-white"}`}>
            <Icon name={x.icon} className="h-[18px] w-[18px]" />{x.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="grid lg:grid-cols-[1.1fr_1fr]">
        <div className="relative min-h-[260px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={d.photo} src={d.photo} alt="" width={1200} height={800} className="hj-fade absolute inset-0 h-full w-full object-cover" />
          <span className="absolute bottom-3 start-3 rounded-md bg-black/55 px-2 py-0.5 text-[12px] text-white/90">{labels.illustration}</span>
        </div>
        <div className="p-6 sm:p-10">
          <p className="text-[15px] text-[#B9C9C7]">{d.biz}</p>
          <p className="mt-6 text-[14px] font-semibold text-teal-300">{labels.tryAsking}</p>
          <ul className="mt-3 space-y-2.5">
            {d.asks.map((q) => (
              <li key={q} className="flex items-start gap-3 text-[19px] leading-snug" dir="auto">
                <span className="mt-1 text-teal-300"><Icon name="mic" className="h-4 w-4" /></span>{locale === "ar" ? `«${q}»` : `\u201c${q}\u201d`}
              </li>
            ))}
          </ul>
          <div className="mt-8"><TestCall key={d.key} demo={d.key} locale={locale} label={labels.talk} tone="dark" /></div>
          <p className="mt-4 text-[14px] leading-relaxed text-[#B9C9C7]">{labels.note}</p>
        </div>
      </div>
    </div>
  );
}
