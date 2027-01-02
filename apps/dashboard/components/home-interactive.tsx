"use client";

// The interactive pieces of the public home page (v3, "one call, start to finish"). Every call
// shown here is a written example and is labelled so on the page; the real call is TestCall.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PLANS, dollars } from "@/lib/core/plans";
import type { Locale } from "@/lib/landing-copy";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400";
const pill = `inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${focus}`;

type Line = { k: "c" | "h" | "a"; t: string; text: string };
type Scene = { tab: string; biz: string; lines: Line[]; rLabel: string; flag: string; urgent?: boolean; rTitle: string; rBody: string };

const c = (t: string, text: string): Line => ({ k: "c", t, text });
const h = (t: string, text: string): Line => ({ k: "h", t, text });
const a = (t: string, text: string): Line => ({ k: "a", t, text });

const SCENES: Record<Locale, Scene[]> = {
  en: [
    { tab: "Restaurant order", biz: "Zaytoon Grill, 7:42 PM", lines: [c("0:00", "Hi, are you open tonight? I want to order for pickup."), h("0:04", "Hi, I'm the AI assistant for Zaytoon Grill. We're open until 11. What would you like?"), c("0:09", "ممكن صحنين شاورما دجاج؟"), h("0:12", "أكيد، صحنين شاورما دجاج. على أي اسم؟"), c("0:16", "أحمد."), a("0:18", "Order sent to the kitchen")], rLabel: "Pickup order, 7:43 PM", flag: "Switched to Arabic", rTitle: "Ahmed: 2 chicken shawarma plates for pickup.", rBody: "Started in English, finished in Arabic. Your note is in English." },
    { tab: "Dental booking", biz: "Bright Smile Dental, 12:15 PM", lines: [c("0:00", "Hi, can I book a cleaning this week?"), h("0:03", "I'm the clinic's AI assistant. Let me check the calendar."), a("0:05", "Checked Google Calendar: 2 open times"), h("0:07", "Thursday at 10 AM or Friday at 2 PM are open. Which works?"), c("0:11", "Thursday, please."), a("0:13", "Booked Thursday 10:00 AM in Google Calendar")], rLabel: "New booking", flag: "In your calendar", rTitle: "Cleaning, Thursday 10:00 AM.", rBody: "New patient. Name and number saved with the booking." },
    { tab: "Urgent, after hours", biz: "Reed Plumbing, 10:51 PM", lines: [c("0:00", "My water heater is leaking all over the floor."), h("0:03", "I'm sorry. I'm the AI assistant for Reed Plumbing. What's your name and the best number to reach you?"), c("0:08", "Sam Reed, 317-555-0199."), h("0:12", "Thanks, Sam. I'm marking this urgent for the team right now."), a("0:14", "Emailed to the owner, marked urgent")], rLabel: "Message, 10:52 PM", flag: "Urgent", urgent: true, rTitle: "Sam Reed, (317) 555-0199.", rBody: "Water heater leaking on the floor. Wants someone as soon as possible." },
    { tab: "Transfer to a person", biz: "Zaytoon Grill, 8:05 PM", lines: [c("0:00", "I need to speak to the manager about my order."), h("0:03", "Of course. I'm the AI assistant. One moment while I get the manager."), a("0:05", "Calling Sara, telling her who and why"), a("0:11", "Sara accepted. Caller connected")], rLabel: "Transferred, 8:05 PM", flag: "Upset caller", urgent: true, rTitle: "Sara took the call after 11 seconds.", rBody: "She heard first: missing dish from tonight's order, caller upset." },
  ],
  ar: [
    { tab: "مسجد، لغتان", biz: "مسجد النور، الخميس ٨:١٠ مساءً", lines: [c("0:00", "Hi, what time is Jumu'ah tomorrow?"), h("0:03", "Hi, I'm the masjid's AI assistant. Jumu'ah is at 1:30 PM."), c("0:07", "طيب، وهل في موقف للسيارات؟"), h("0:10", "نعم، الموقف خلف المسجد ومجاني."), a("0:13", "أُجيب عن السؤالين من المعلومات المعتمدة")], rLabel: "مكالمة، ٨:١١ مساءً", flag: "انتقل إلى العربية", rTitle: "سأل عن موعد الجمعة والموقف.", rBody: "بدأ بالإنجليزية وأكمل بالعربية. لا يحتاج متابعة." },
    { tab: "طلب من مطعم", biz: "مطعم الزيتون، ٧:٤٢ مساءً", lines: [c("0:00", "السلام عليكم، مفتوحين الليلة؟ بدي أطلب استلام."), h("0:04", "وعليكم السلام، أنا المساعد الذكي لمطعم الزيتون. مفتوحين حتى الساعة ١١. شو حابب تطلب؟"), c("0:09", "صحنين شاورما دجاج."), h("0:12", "تمام، صحنين شاورما دجاج. على أي اسم؟"), c("0:15", "أحمد."), a("0:17", "أُرسل الطلب إلى المطبخ")], rLabel: "طلب استلام، ٧:٤٣ مساءً", flag: "طلب جديد", rTitle: "أحمد: صحنان شاورما دجاج للاستلام.", rBody: "الاسم والرقم محفوظان مع الطلب." },
    { tab: "حجز في عيادة", biz: "عيادة الابتسامة، ١٢:١٥ ظهرًا", lines: [c("0:00", "مرحبا، أبغى موعد تنظيف أسنان هالأسبوع."), h("0:03", "أهلًا، أنا المساعد الذكي للعيادة. لحظة أشوف التقويم."), a("0:05", "فحص تقويم جوجل: وقتان متاحان"), h("0:07", "متاح الخميس ١٠ الصبح أو الجمعة ٢ الظهر. أيهم يناسبك؟"), c("0:11", "الخميس."), a("0:13", "حُجز الخميس ١٠:٠٠ صباحًا في تقويم جوجل")], rLabel: "حجز جديد", flag: "في تقويمك", rTitle: "تنظيف أسنان، الخميس ١٠:٠٠ صباحًا.", rBody: "مريض جديد. الاسم والرقم محفوظان مع الموعد." },
    { tab: "تحويل لشخص", biz: "مطعم الزيتون، ٨:٠٥ مساءً", lines: [c("0:00", "لو سمحت بدي أحكي مع المدير، في مشكلة بطلبي."), h("0:03", "أكيد، أنا المساعد الذكي. لحظة أوصلك بالمدير."), a("0:05", "يتصل بسارة ويخبرها من المتصل ولماذا"), a("0:11", "ردّت سارة ووُصل المتصل")], rLabel: "تحويل، ٨:٠٥ مساءً", flag: "متصل منزعج", urgent: true, rTitle: "ردّت سارة بعد ١١ ثانية.", rBody: "سمعت قبل الرد: صنف ناقص من طلب الليلة، والمتصل منزعج." },
  ],
};

const T = {
  en: { pick: "Pick a call", incoming: "Incoming call", play: "Play call", playing: "Playing", caller: "Caller", hajib: "Hajib", note: "Written example, not a recording.", real: "Talk to the real thing" },
  ar: { pick: "اختر مكالمة", incoming: "مكالمة واردة", play: "شغّل المكالمة", playing: "جارٍ التشغيل", caller: "المتصل", hajib: "حاجب", note: "مثال مكتوب وليس تسجيلًا.", real: "كلّم حاجب الحقيقي" },
};

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

export function CallPlayer({ locale }: { locale: Locale }) {
  const scenes = SCENES[locale];
  const t = T[locale];
  const [sc, setSc] = useState(0);
  const [step, setStep] = useState(99);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const reduced = useReducedMotion();
  const cur = scenes[sc];

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  useEffect(() => { if (reduced && timer.current) { clearInterval(timer.current); timer.current = null; setPlaying(false); setStep(99); } }, [reduced]);

  function start(i: number) {
    if (timer.current) clearInterval(timer.current);
    setSc(i);
    if (reduced) { setStep(99); setPlaying(false); return; }
    let n = 1;
    setStep(1);
    setPlaying(true);
    timer.current = setInterval(() => {
      n += 1;
      if (n > scenes[i].lines.length) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setPlaying(false);
        setStep(99);
      } else setStep(n);
    }, 1500);
  }

  const shown = cur.lines.slice(0, Math.min(step, cur.lines.length));
  return (
    <div className="rounded-[28px] border border-white/10 bg-ink-2 p-5 sm:p-6">
      <div role="tablist" aria-label={t.pick} className="flex flex-wrap gap-2">
        {scenes.map((s, i) => (
          <button key={s.tab} type="button" role="tab" aria-selected={sc === i} onClick={() => start(i)} className={`${pill} ${sc === i ? "border-[#F2ECE1] bg-[#F2ECE1] text-ink" : "border-white/15 text-white hover:border-white/40"}`}>{s.tab}</button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-ink px-4 py-3">
        <span aria-hidden className={`hidden h-11 w-11 flex-none items-center justify-center rounded-full bg-teal-400 min-[401px]:inline-flex ${playing ? "hj-ring" : ""}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#04201B" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" /></svg>
        </span>
        <div className="min-w-0 flex-1"><b className="block text-[15px] text-white">{t.incoming}</b><span className="block text-[13px] text-white/60">{cur.biz}</span></div>
        <span aria-hidden className="hj-wave hidden h-6 items-center gap-[3px] sm:flex">{[10, 20, 24, 14, 22, 9, 18, 12].map((v, i) => <span key={i} style={{ height: v, animationDelay: `${i / 10}s` }} />)}</span>
        <button type="button" onClick={() => start(sc)} className={`inline-flex min-h-11 flex-none items-center rounded-full bg-[#F2ECE1] px-4 text-sm font-bold text-ink ${focus}`}>{playing ? t.playing : t.play}</button>
      </div>
      <div aria-live="polite" className="mt-3 flex min-h-[300px] flex-col gap-2.5">
        {shown.map((l, i) => {
          const last = playing && i === shown.length - 1;
          return (
            <div key={`${sc}-${i}`} className={`hj-rise flex items-start gap-3 ${playing && !last ? "opacity-70" : ""}`}>
              <span dir="ltr" className="w-9 flex-none pt-3 text-xs tabular-nums text-white/50">{l.t}</span>
              {l.k === "a" ? (
                <p className="inline-flex items-center gap-2 rounded-xl border border-dashed border-teal-400/50 px-3.5 py-2.5 text-sm text-teal-200">
                  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4.5 4.5L19 7" /></svg>{l.text}
                </p>
              ) : (
                <p className={`max-w-[88%] rounded-2xl border px-4 py-2.5 text-[15px] leading-relaxed ${l.k === "c" ? "bg-white/[0.06] text-white" : "bg-teal-400/[0.12] text-teal-50"} ${last ? "border-teal-400/80" : "border-transparent"}`}>
                  <span className="block text-[11px] font-semibold opacity-75">{l.k === "c" ? t.caller : t.hajib}</span><span dir="auto" className="block">{l.text}</span>
                </p>
              )}
            </div>
          );
        })}
        {!playing && (
          <div className="hj-rise hj-receipt ms-12 mt-2 mb-3 rounded-t-2xl bg-[#FBF8F2] px-4 py-3.5 text-ink">
            <div className="flex justify-between gap-3 text-xs font-semibold text-[#5A5247]"><span>{cur.rLabel}</span><span className={cur.urgent ? "text-[#9A4A00]" : "text-teal-700"}>{cur.flag}</span></div>
            <p className="mt-1 text-[16px] font-semibold leading-snug">{cur.rTitle}</p>
            <p className="mt-1 text-sm leading-relaxed text-[#4A4338]">{cur.rBody}</p>
          </div>
        )}
      </div>
      <p className="mt-4 text-[13px] text-white/60">{t.note} <a href="#demo" className={`rounded text-teal-300 underline underline-offset-4 ${focus}`}>{t.real}</a></p>
    </div>
  );
}

const DO = {
  en: {
    tabs: ["Books appointments", "Transfers with context", "Calls back"],
    book: { c1: "Caller: \"Could I come in Thursday morning?\"", h1: "Hajib: \"Thursday at 10 AM is open. Shall I book it?\"", c2: "Caller: \"Yes please.\"", btn: "Book it", undo: "Undo", body: "Hajib checks your Google Calendar for open times and books the one the caller picks. It only offers times your calendar shows as free.", cal: "Google Calendar", week: "This week", busy: "Busy", open: "Open", booked: "Booked", days: ["Tue", "Wed", "Thu", "Fri"] },
    transfer: { body: "When a caller asks for a person, or the call needs one, Hajib rings your team member first and tells them who is calling and why. They accept, and the caller is connected. If nobody picks up, Hajib takes a message instead. It never says a transfer worked when it did not.", caller: "Ahmed, caller", hold: "On hold, hearing \"One moment while I get the manager\"", brief: "To Sara, before she picks up: \"Ahmed is calling about a missing dish from tonight's order. He is upset.\"", sara: "Sara, manager", ok: "Accepted. Ahmed is connected." },
    callback: { body: "Want to get back to someone? Start a callback from your dashboard. Hajib calls them as your assistant, says it is an AI, handles what they need and logs how it went. Callbacks come from the same calls in your plan.", t1: "Saturday, 9:12 AM", l1: "Maria called about a Saturday haircut, left her number.", t2: "9:20 AM, you tapped Call back", l2: "Hajib: \"Hi Maria, this is the AI assistant for Lux Salon, returning your call.\"", r: "Result", rt: "Maria is booked for Saturday at 11 AM." },
  },
  ar: {
    tabs: ["يحجز المواعيد", "يحوّل مع تعريف", "يعاود الاتصال"],
    book: { c1: "المتصل: \"ممكن آجي الخميس الصبح؟\"", h1: "حاجب: \"الخميس الساعة ١٠ متاح. أحجزه لك؟\"", c2: "المتصل: \"إي، لو سمحت.\"", btn: "احجزه", undo: "تراجع", body: "يرى حاجب الأوقات المتاحة في تقويم جوجل ويحجز الوقت الذي يختاره المتصل. لا يعرض إلا الأوقات الفارغة في تقويمك.", cal: "تقويم جوجل", week: "هذا الأسبوع", busy: "مشغول", open: "متاح", booked: "محجوز", days: ["الثلاثاء", "الأربعاء", "الخميس", "الجمعة"] },
    transfer: { body: "حين يطلب المتصل شخصًا، أو تحتاج المكالمة لذلك، يتصل حاجب بأحد فريقك أولًا ويخبره من المتصل ولماذا، ثم يوصله. وإن لم يردّ أحد يأخذ رسالة، ولا يدّعي أبدًا أن التحويل تم.", caller: "أحمد، المتصل", hold: "ينتظر ويسمع: \"لحظة أوصلك بالمدير\"", brief: "لسارة قبل أن ترد: \"أحمد يتصل بخصوص صنف ناقص من طلب الليلة. وهو منزعج.\"", sara: "سارة، المديرة", ok: "ردّت، ووُصل أحمد." },
    callback: { body: "تريد أن تعود لأحد؟ ابدأ معاودة الاتصال من لوحة التحكم. يتصل حاجب بالعميل كمساعدك، ويعرّف بأنه ذكاء اصطناعي، وينجز ما يحتاجه ويسجّل النتيجة. من نفس مكالمات خطتك.", t1: "السبت، ٩:١٢ صباحًا", l1: "اتصلت ماريا بخصوص قصّة شعر يوم السبت وتركت رقمها.", t2: "٩:٢٠ صباحًا، ضغطت على معاودة الاتصال", l2: "حاجب: \"مرحبا ماريا، أنا المساعد الذكي لصالون لوكس، أعاود اتصالك.\"", r: "النتيجة", rt: "حُجز لماريا يوم السبت الساعة ١١ صباحًا." },
  },
};

export function DoTabs({ locale }: { locale: Locale }) {
  const t = DO[locale];
  const [tab, setTab] = useState(0);
  const [booked, setBooked] = useState(false);
  const d = t.book.days;
  const grid: [string, "busy" | "open" | "new"][][] = [
    [["9:00", "busy"], ["11:00", "busy"], ["2:00", "open"]],
    [["9:00", "busy"], ["1:00", "busy"], ["3:00", "busy"]],
    [["9:00", "busy"], ["10:00", booked ? "new" : "open"], ["1:00", "busy"]],
    [["10:00", "busy"], ["2:00", "open"], ["4:00", "busy"]],
  ];
  const word = { busy: t.book.busy, open: t.book.open, new: t.book.booked };
  return (
    <div>
      <div role="tablist" className="mt-6 flex flex-wrap gap-2">
        {t.tabs.map((label, i) => (
          <button key={label} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)} className={`${pill} min-h-11 ${tab === i ? "border-teal-400 bg-teal-400 text-[#04201B]" : "border-white/15 text-white hover:border-white/40"}`}>{label}</button>
        ))}
      </div>
      <div className="mt-5 rounded-3xl border border-white/10 bg-ink-2 p-5 sm:p-7">
        {tab === 0 && (
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div className="flex flex-col gap-2.5">
              <p className="rounded-2xl bg-white/[0.06] px-4 py-3 text-[15px]">{t.book.c1}</p>
              <p className="ms-auto max-w-[90%] rounded-2xl bg-teal-400/[0.14] px-4 py-3 text-[15px] text-teal-50">{t.book.h1}</p>
              <p className="rounded-2xl bg-white/[0.06] px-4 py-3 text-[15px]">{t.book.c2}</p>
              <button type="button" onClick={() => setBooked(!booked)} aria-pressed={booked} className={`mt-2 inline-flex min-h-11 w-fit items-center rounded-full bg-[#F2ECE1] px-5 font-bold text-ink ${focus}`}>{booked ? t.book.undo : t.book.btn}</button>
              <p className="mt-2 text-[15px] leading-relaxed text-white/75">{t.book.body}</p>
            </div>
            <div className="rounded-2xl bg-[#FBF8F2] p-4 text-ink">
              <div className="flex justify-between text-[13px] font-semibold text-[#5A5247]"><span>{t.book.cal}</span><span>{t.book.week}</span></div>
              <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
                {grid.map((col, i) => (
                  <div key={i} className="flex flex-col gap-1.5">
                    <b className="text-[13px]">{d[i]}</b>
                    {col.map(([time, st]) => (
                      <span key={time} dir="auto" className={`rounded-lg px-1.5 py-2 ${st === "busy" ? "bg-[#E8DFCE] text-[#6E6456]" : st === "new" ? "bg-teal-400 font-bold" : "bg-white"}`}><span dir="ltr">{time}</span> {word[st]}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {tab === 1 && (
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <p className="text-[15px] leading-relaxed text-white/75">{t.transfer.body}</p>
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3.5"><span className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#1C3A40] text-sm font-bold">A</span><div><b className="text-[15px]">{t.transfer.caller}</b><span className="block text-[13px] text-white/60">{t.transfer.hold}</span></div></div>
              <div className="rounded-2xl border border-dashed border-teal-400/50 px-4 py-3.5 text-[15px] leading-relaxed text-teal-200">{t.transfer.brief}</div>
              <div className="flex items-center gap-3 rounded-2xl bg-[#F2ECE1] px-4 py-3.5 text-ink"><span className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-full bg-teal-400 text-sm font-bold">S</span><div><b className="text-[15px]">{t.transfer.sara}</b><span className="block text-[13px] text-[#4A4338]">{t.transfer.ok}</span></div></div>
            </div>
          </div>
        )}
        {tab === 2 && (
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <p className="text-[15px] leading-relaxed text-white/75">{t.callback.body}</p>
            <div className="border-s-2 border-white/15 ps-4">
              <div className="pb-4 pt-1"><span className="text-xs text-white/60">{t.callback.t1}</span><p className="mt-1 text-[15px]">{t.callback.l1}</p></div>
              <div className="pb-4 pt-1"><span className="text-xs text-white/60">{t.callback.t2}</span><p className="mt-1 text-[15px]">{t.callback.l2}</p></div>
              <div className="hj-receipt rounded-t-2xl bg-[#FBF8F2] px-4 py-3.5 text-ink"><span className="text-xs font-semibold text-teal-700">{t.callback.r}</span><p className="mt-1 text-[15px] font-semibold">{t.callback.rt}</p></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const APPROVE = {
  en: { title: "Answers you approve", asked: "A caller asked something Hajib could not answer:", q: "\"Do you have gluten-free bread?\"", ans: "Yes, on weekends. Ask us to set one aside.", btn: "Approve answer", done: "Approved", before: "Until you approve it, Hajib says it will pass the question on and takes a message.", after: "Next caller who asks hears: \"Yes, on weekends. Ask us to set one aside.\"" },
  ar: { title: "إجابات تعتمدها أنت", asked: "سأل متصل سؤالًا لم يعرف حاجب جوابه:", q: "\"هل عندكم توصيل إلى كارمل؟\"", ans: "نعم، ضمن ٨ كم من المحل.", btn: "اعتمد الإجابة", done: "تم الاعتماد", before: "قبل أن تعتمدها، يقول حاجب إنه سينقل السؤال ويأخذ رسالة.", after: "المتصل القادم الذي يسأل سيسمع: \"نعم، ضمن ٨ كم من المحل.\"" },
};

export function ApproveCard({ locale }: { locale: Locale }) {
  const t = APPROVE[locale];
  const [ok, setOk] = useState(false);
  return (
    <div className="rounded-3xl bg-[#FBF8F2] p-6 text-ink">
      <b className="text-base">{t.title}</b>
      <p className="mt-3 text-sm text-[#5A5247]">{t.asked}</p>
      <p className="mt-1 text-[17px] font-semibold">{t.q}</p>
      <div className="mt-3 rounded-xl border border-[#D9CDB8] bg-white px-3.5 py-3 text-[15px]">{t.ans}</div>
      <button type="button" onClick={() => setOk(!ok)} aria-pressed={ok} className={`mt-4 inline-flex min-h-11 items-center rounded-full px-5 font-bold text-[#FBF8F2] ${ok ? "bg-teal-700" : "bg-ink"} ${focus}`}>{ok ? t.done : t.btn}</button>
      <p className="mt-3 text-sm leading-relaxed text-[#4A4338]" aria-live="polite">{ok ? t.after : t.before}</p>
    </div>
  );
}

const MCP = {
  en: [
    { label: "Who called today?", ask: "Who called today, and does anyone need a call back?", tools: [["list_calls", "today"], ["list_messages", "not yet handled"]], answer: "9 calls today. Two need you:\nSam Reed, water heater leaking, marked urgent.\nLayla Haddad, catering for 40 on Saturday, asked for a callback." },
    { label: "Set Ramadan hours", ask: "For Ramadan we open 6 PM to 2 AM every day. Update Hajib.", tools: [["get_receptionist", "read the setup"], ["set_weekly_hours", "every day, 6:00 PM to 2:00 AM"]], answer: "Done. Hajib now tells callers you are open 6 PM to 2 AM every day. Want me to add a closure for Eid?" },
    { label: "Answer what callers asked", ask: "What did callers ask this week that Hajib could not answer?", tools: [["list_unanswered", "3 questions"], ["answer_question", "gluten-free bread, after you confirmed"]], answer: "Three questions: gluten-free bread, delivery to Carmel, parking. You told me the bread answer, so I added it. The other two are waiting for you." },
  ],
  ar: [
    { label: "من اتصل اليوم؟", ask: "من اتصل اليوم، وهل أحد يحتاج أن أعاود الاتصال به؟", tools: [["list_calls", "اليوم"], ["list_messages", "لم تُعالج بعد"]], answer: "٩ مكالمات اليوم. اثنان يحتاجانك:\nسامي رضا، تسريب من سخّان الماء، عاجل.\nليلى حداد، ضيافة لـ٤٠ شخصًا يوم السبت، طلبت معاودة الاتصال." },
    { label: "ساعات رمضان", ask: "في رمضان نفتح من ٦ مساءً حتى ٢ فجرًا كل يوم. حدّث حاجب.", tools: [["get_receptionist", "قراءة الإعداد"], ["set_weekly_hours", "كل يوم، ٦:٠٠ م حتى ٢:٠٠ ص"]], answer: "تم. يخبر حاجب المتصلين الآن أنكم تفتحون من ٦ مساءً حتى ٢ فجرًا كل يوم. أضيف إغلاقًا للعيد؟" },
    { label: "أجب عن أسئلة المتصلين", ask: "ما الأسئلة التي لم يعرف حاجب جوابها هذا الأسبوع؟", tools: [["list_unanswered", "٣ أسئلة"], ["answer_question", "التوصيل، بعد أن أكدت"]], answer: "ثلاثة أسئلة: التوصيل إلى كارمل، الموقف، وخبز بدون غلوتين. أعطيتني جواب التوصيل فأضفته. السؤالان الآخران بانتظارك." },
  ],
};

export function McpChat({ locale }: { locale: Locale }) {
  const asks = MCP[locale];
  const [i, setI] = useState(0);
  const cur = asks[i];
  return (
    <div className="rounded-[26px] border border-sand-2 bg-white p-5 shadow-[0_24px_60px_-30px_rgba(7,23,27,0.35)] sm:p-6">
      <div role="tablist" className="flex flex-wrap gap-2">
        {asks.map((a, n) => (
          <button key={a.label} type="button" role="tab" aria-selected={i === n} onClick={() => setI(n)} className={`${pill} ${i === n ? "border-ink bg-ink text-white" : "border-[#D9CDB8] bg-white text-ink hover:border-ink/40"}`}>{a.label}</button>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-3" aria-live="polite">
        <p className="ms-auto max-w-[86%] rounded-[18px] rounded-ee-md bg-ink px-4 py-3 text-[15px] leading-relaxed text-white">{cur.ask}</p>
        <div className="flex flex-col items-start gap-1.5">
          {cur.tools.map(([name, note]) => (
            <span key={name} className="inline-flex items-center gap-2 rounded-lg bg-[#F4EEE3] px-2.5 py-1.5 text-[13px] text-[#3D4547]">
              <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#007A69" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4.5 4.5L19 7" /></svg>
              <b dir="ltr" className="font-mono font-semibold text-ink">{name}</b>{note}
            </span>
          ))}
        </div>
        <p className="max-w-[92%] whitespace-pre-line rounded-[18px] rounded-es-md bg-[#F4EEE3] px-4 py-3 text-[15px] leading-relaxed">{cur.answer}</p>
      </div>
      <p className="mt-4 text-[13px] text-[#5A5247]">{locale === "ar" ? "مثال مكتوب لمحادثة مع Claude، وليس تسجيلًا." : "Written example of a Claude chat, not a recording."}</p>
    </div>
  );
}

const PRICE = {
  en: { ask: "About how many calls does your business get a month?", vols: ["Under 40", "40 to 150", "150 to 350", "350 to 800", "More than 800"], names: { lite: "Lite", starter: "Starter", growth: "Growth", pro: "Pro" }, fits: "Fits you", mo: "/mo", calls: (n: number) => `${n} calls a month`, per: (c: string) => `About ${c} a call`, start: "Start free", more: "More than 800 calls a month? Start on Pro and contact us to raise your allowance.", unsure: "Not sure? Start the trial and the dashboard shows how many calls you really get." },
  ar: { ask: "كم مكالمة تقريبًا يستقبل نشاطك في الشهر؟", vols: ["أقل من ٤٠", "٤٠ إلى ١٥٠", "١٥٠ إلى ٣٥٠", "٣٥٠ إلى ٨٠٠", "أكثر من ٨٠٠"], names: { lite: "البداية", starter: "الأساسية", growth: "النمو", pro: "الاحترافية" }, fits: "تناسبك", mo: " شهريًا", calls: (n: number) => `${n.toLocaleString("ar-EG")} مكالمة في الشهر`, per: (c: string) => `نحو ${c} للمكالمة`, start: "ابدأ مجانًا", more: "أكثر من ٨٠٠ مكالمة في الشهر؟ ابدأ بالاحترافية وتواصل معنا لرفع رصيدك.", unsure: "غير متأكد؟ ابدأ التجربة، ولوحة التحكم تريك عدد مكالماتك الفعلي." },
};

export function PriceFinder({ locale }: { locale: Locale }) {
  const t = PRICE[locale];
  const [vol, setVol] = useState(2);
  const pick = Math.min(vol, 3);
  return (
    <div>
      <p className="mt-4 text-lg text-white/80">{t.ask}</p>
      <div role="radiogroup" aria-label={t.ask} className="mt-4 flex flex-wrap gap-2">
        {t.vols.map((label, i) => (
          <button key={label} type="button" role="radio" aria-checked={vol === i} onClick={() => setVol(i)} className={`${pill} min-h-11 ${vol === i ? "border-[#F2ECE1] bg-[#F2ECE1] text-ink" : "border-white/15 text-white hover:border-white/40"}`}>{label}</button>
        ))}
      </div>
      <div className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((p, i) => {
          const on = pick === i;
          const per = `${Math.round(p.priceCents / p.calls)}¢`;
          return (
            <div key={p.key} className={`rounded-[22px] border p-6 ${on ? "border-[#F2ECE1] bg-[#F2ECE1] text-ink" : "border-white/10 bg-ink-2 text-white"}`}>
              <div className="flex items-center justify-between"><b className="text-[17px]">{t.names[p.key]}</b>{on && <span className="text-xs font-bold">{t.fits}</span>}</div>
              <p className="mt-3 text-[52px] font-extrabold leading-none tracking-[-0.045em]"><span dir="ltr">{dollars(p.priceCents)}</span><span className="text-base font-medium tracking-normal">{t.mo}</span></p>
              <p className="mt-2.5 font-semibold">{t.calls(p.calls)}</p>
              <p className="mt-1 text-sm opacity-80">{t.per(per)}</p>
              <Link href={`/signup?plan=${p.key}`} className={`mt-5 flex min-h-12 items-center justify-center rounded-full font-bold ${on ? "bg-ink text-white" : "bg-white/10 text-white hover:bg-white/15"} ${focus}`}>{t.start}</Link>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-[15px] text-white/75">{vol === 4 ? t.more : t.unsure}</p>
    </div>
  );
}
