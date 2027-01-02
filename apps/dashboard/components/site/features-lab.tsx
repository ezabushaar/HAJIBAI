"use client";

// Four directions for the "Built for real front-desk work" section. English only until one is picked.
// All sample content is made up and labelled "Sample".
import Image from "next/image";
import { useState } from "react";
import { Icon, type IconName } from "@/components/site/ui";

const h2 = "text-[38px] font-bold leading-[1.05] tracking-[-0.045em] sm:text-[52px]";
const Tag = ({ dark }: { dark?: boolean }) => <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${dark ? "bg-white/10 text-[#B9C9C7]" : "bg-canvas text-slate"}`}>Sample</span>;

// ---------- A. One call, start to finish ----------
const STEPS: Array<{ t: string; icon: IconName; feat: string; who: "caller" | "hajib" | "sys"; line: string }> = [
  { t: "0:02", icon: "phone", feat: "Answers 24/7", who: "hajib", line: "السلام عليكم، مطعم بيت الشاورما. I'm Hajib, an AI assistant. How can I help?" },
  { t: "0:09", icon: "globe", feat: "English and Arabic", who: "caller", line: "وعليكم السلام، ممكن أحجز طاولة؟ Actually, English is fine." },
  { t: "0:21", icon: "cal", feat: "Books appointments", who: "hajib", line: "Saturday at 7 pm for four is open. Shall I book it under Omar?" },
  { t: "0:48", icon: "alert", feat: "Urgent alerts", who: "caller", line: "Also, my order last night was wrong and I'm pretty upset." },
  { t: "0:55", icon: "transfer", feat: "Warm transfer", who: "sys", line: "Transferring to Sara: \"Omar, upset about last night's order. Table booked Sat 7 pm.\"" },
  { t: "1:30", icon: "mail", feat: "Note after every call", who: "sys", line: "Note sent: booking made, complaint handed to Sara, follow up tomorrow." },
];
export function DirA() {
  const [on, setOn] = useState(2);
  return (
    <section className="bg-ink py-20 text-white">
      <div className="mx-auto grid max-w-[1200px] gap-12 px-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2 className={h2}>One call. Six things handled.</h2>
          <p className="mt-4 max-w-[40ch] text-[18px] text-[#B9C9C7]">Follow a single call and see what Hajib does at each moment. Tap a step.</p>
          <ul className="mt-8 space-y-1.5">
            {STEPS.map((s, i) => (
              <li key={s.t}><button onClick={() => setOn(i)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-[16px] transition-colors ${i === on ? "bg-white/10 text-white" : "text-[#B9C9C7] hover:bg-white/5"}`}>
                <Icon name={s.icon} className={`h-5 w-5 ${i === on ? "text-teal-300" : ""}`} /><span className="font-semibold">{s.feat}</span><span className="ms-auto tabular-nums text-[14px] opacity-70">{s.t}</span>
              </button></li>
            ))}
          </ul>
        </div>
        <div className="relative rounded-3xl bg-white/[0.04] p-6 ring-1 ring-white/10">
          <div className="mb-4 flex items-center justify-between"><span className="flex items-center gap-2 text-[14px]"><span className="h-2 w-2 animate-pulse rounded-full bg-teal-400" />Live call, Bayt Shawarma</span><Tag dark /></div>
          <ol className="relative space-y-3 border-s border-white/15 ps-6">
            {STEPS.map((s, i) => (
              <li key={s.t} className={`relative transition-opacity ${i <= on ? "opacity-100" : "opacity-25"}`}>
                <span className={`absolute -start-[33px] top-2 flex h-4 w-4 items-center justify-center rounded-full ${i === on ? "bg-teal-400" : i < on ? "bg-white/60" : "bg-white/20"}`} />
                <p className="text-[12px] tabular-nums text-[#8FA5A2]">{s.t} · {s.who === "caller" ? "Caller" : s.who === "hajib" ? "Hajib" : "Hajib for your team"}</p>
                <p className={`mt-1 rounded-2xl px-4 py-2.5 text-[15px] ${s.who === "hajib" ? "bg-teal-500 text-ink" : s.who === "caller" ? "bg-white/10" : "bg-[#F7F2E8] text-ink"} ${i === on ? "ring-2 ring-teal-300" : ""}`}>{s.line}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

// ---------- B. Bento: every tile shows the feature ----------
export function DirB() {
  const card = "relative overflow-hidden rounded-3xl bg-white p-6 text-ink";
  return (
    <section className="bg-ink py-20 text-white">
      <div className="mx-auto max-w-[1200px] px-8">
        <h2 className={h2}>Built for real front-desk work.</h2>
        <div className="mt-10 grid auto-rows-[220px] gap-4 md:grid-cols-4">
          <div className={`${card} md:col-span-2`}>
            <p className="text-[20px] font-semibold">English and Arabic, same call</p>
            <div className="mt-5 space-y-2 text-[15px]">
              <p className="w-fit rounded-2xl bg-canvas px-4 py-2">Do you deliver to Carmel?</p>
              <p className="ms-auto w-fit rounded-2xl bg-teal-500 px-4 py-2" dir="rtl">نعم، نوصّل إلى كارمل خلال ساعة.</p>
            </div>
          </div>
          <div className={card}>
            <p className="text-[20px] font-semibold">Books it</p>
            <div className="mt-4 grid grid-cols-3 gap-1.5 text-center text-[13px]">
              {["Fri 5", "Sat 11", "Sat 2", "Sat 4", "Mon 9", "Mon 1"].map((d, i) => <span key={d} className={`rounded-lg py-2 ${i === 2 ? "bg-ink text-white" : "bg-canvas"}`}>{d}</span>)}
            </div>
            <p className="mt-3 text-[13px] text-slate">Google or Outlook</p>
          </div>
          <div className={`${card} bg-teal-500`}>
            <p className="text-[20px] font-semibold">Listen and take over</p>
            <div className="mt-6 flex h-10 items-center gap-[3px]" style={{ direction: "ltr" }}>{[8,18,30,14,26,34,12,22,30,10,20,28,16,8,24,32,12].map((h,i)=><span key={i} className="w-1 rounded-full bg-ink/70" style={{height:h}}/>)}</div>
            <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-[14px] font-semibold text-white"><Icon name="mic" className="h-4 w-4" />Take over</span>
          </div>
          <div className={card}>
            <p className="text-[20px] font-semibold">Warm transfer</p>
            <div className="mt-4 rounded-2xl bg-canvas p-3 text-[14px]"><span className="flex items-center gap-2 font-semibold"><Icon name="transfer" className="h-4 w-4 text-teal-700" />To Sara</span><span className="mt-1 block text-slate">&quot;Dana, wants a quote for a new water heater.&quot;</span></div>
          </div>
          <div className={`${card} md:col-span-2`}>
            <div className="flex items-start justify-between"><p className="text-[20px] font-semibold">A note after every call</p><Tag /></div>
            <div className="mt-4 rounded-2xl border border-line p-4 text-[14px]">
              <span className="flex items-center gap-2 font-semibold"><Icon name="mail" className="h-4 w-4 text-teal-700" />Missed you at 7:42 pm: Jen</span>
              <span className="mt-1 block text-slate">Wants the blue rain jacket in medium. Call back before noon.</span>
              <span className="mt-3 inline-flex rounded-full bg-warning-subtle px-2.5 py-0.5 text-[12px] font-semibold text-warning-text">Needs a call back</span>
            </div>
          </div>
          <div className={card}>
            <p className="text-[20px] font-semibold">Works with your tools</p>
            <div className="mt-5 grid grid-cols-2 gap-3">{["hubspot","zapier","make","google"].map(b=><span key={b} className="flex h-12 items-center justify-center rounded-xl bg-canvas"><Image src={`/brands/${b}.svg`} alt={b} width={72} height={24} className="h-6 w-auto" /></span>)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- C. Feature list + phone that changes ----------
const PH: Array<{ icon: IconName; t: string; b: string; screen: React.ReactNode }> = [
  { icon: "globe", t: "English and Arabic", b: "Switches language the moment the caller does.", screen: <><p className="rounded-2xl bg-white/10 px-3 py-2">Hi, are you open today?</p><p className="ms-auto w-fit rounded-2xl bg-teal-500 px-3 py-2 text-ink">Yes, until 9 pm.</p><p className="rounded-2xl bg-white/10 px-3 py-2" dir="rtl">طيب، عندكم توصيل؟</p><p className="ms-auto w-fit rounded-2xl bg-teal-500 px-3 py-2 text-ink" dir="rtl">نعم، حتى ٥ أميال.</p></> },
  { icon: "cal", t: "Books appointments", b: "Finds an open slot and puts it on your calendar.", screen: <><p className="text-[13px] text-[#B9C9C7]">Booked</p><p className="rounded-2xl bg-white p-3 text-ink"><b>Haircut, Sara</b><br />Sat, 2:00 pm, 45 min</p><p className="text-[13px] text-[#B9C9C7]">Added to Google Calendar</p></> },
  { icon: "transfer", t: "Warm transfer", b: "Tells your team who is calling and why before connecting.", screen: <><p className="text-[13px] text-[#B9C9C7]">Incoming transfer</p><p className="rounded-2xl bg-white p-3 text-ink"><b>Dana M.</b><br />Leaking water heater, wants someone today.</p><span className="flex gap-2"><span className="flex-1 rounded-xl bg-teal-500 py-2 text-center text-ink">Accept</span><span className="flex-1 rounded-xl bg-white/10 py-2 text-center">Send to note</span></span></> },
  { icon: "alert", t: "Urgent alerts", b: "Upset or urgent callers reach you first.", screen: <><p className="rounded-2xl bg-[#FDE8E4] p-3 text-[#8A2A1B]"><b>Urgent: upset caller</b><br />Wrong order last night. Wants a call back now.</p><p className="text-[13px] text-[#B9C9C7]">Sent by email and in your dashboard</p></> },
];
export function DirC() {
  const [on, setOn] = useState(0);
  return (
    <section className="bg-sand py-20 text-ink">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h2 className={h2}>See it work, one feature at a time.</h2>
          <div className="mt-8 divide-y divide-sand-2 border-y border-sand-2">
            {PH.map((p, i) => (
              <button key={p.t} onClick={() => setOn(i)} className="flex w-full items-start gap-4 py-5 text-start">
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${i === on ? "bg-ink text-teal-300" : "bg-white text-ink"}`}><Icon name={p.icon} className="h-5 w-5" /></span>
                <span><span className="block text-[20px] font-semibold">{p.t}</span>{i === on && <span className="mt-1 block text-[16px] text-slate">{p.b}</span>}</span>
                <Icon name="chevron" className={`ms-auto mt-2 h-5 w-5 transition-transform ${i === on ? "rotate-180" : ""}`} />
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto w-[300px] rounded-[44px] bg-ink p-3 shadow-2xl">
          <div className="h-[560px] rounded-[34px] bg-ink-2 p-5 text-[15px] text-white">
            <div className="mb-6 flex items-center justify-between text-[12px] text-[#B9C9C7]"><span>Hajib</span><Tag dark /></div>
            <div key={on} className="space-y-3">{PH[on].screen}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- D. Without Hajib / With Hajib ----------
const ROWS: Array<[string, string, IconName]> = [
  ["A customer calls at 8:40 pm. Nobody answers.", "Hajib answers, takes the order details, and you get a note.", "clock"],
  ["Caller prefers Arabic. Staff only speak English.", "Hajib answers in Arabic and switches back if they do.", "globe"],
  ["You're with a client. Voicemail fills up.", "Hajib books the appointment on your calendar.", "cal"],
  ["An upset caller waits on hold.", "You get an urgent alert and a warm transfer.", "alert"],
  ["You call back not knowing what they wanted.", "Every call comes with a short summary.", "note"],
];
export function DirD() {
  return (
    <section className="bg-ink py-20 text-white">
      <div className="mx-auto max-w-[1100px] px-8">
        <h2 className={`text-center ${h2}`}>The same calls, handled.</h2>
        <div className="mt-12 hidden grid-cols-[1fr_auto_1fr] gap-x-6 text-[13px] sm:grid font-semibold text-[#8FA5A2]"><span>Without Hajib</span><span /><span className="text-teal-300">With Hajib</span></div>
        <div className="mt-3 space-y-3">
          {ROWS.map(([a, b, ic]) => (
            <div key={a} className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-x-6">
              <p className="rounded-2xl bg-white/[0.05] px-5 py-4 text-[16px] text-[#B9C9C7] line-through decoration-white/20">{a}</p>
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-teal-500 text-ink"><Icon name={ic} className="h-5 w-5" /></span>
              <p className="rounded-2xl bg-white px-5 py-4 text-[16px] font-medium text-ink">{b}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
