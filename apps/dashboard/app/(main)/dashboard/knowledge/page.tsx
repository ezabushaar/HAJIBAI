import { loadReceptionistStatus } from "@/lib/server/receptionist-status";
import { loadSetup } from "@/lib/setup";
import { RowIcon } from "@/components/row-icon";
import { StateChip } from "@/components/page";
import Link from "next/link";
import { addNote, answerGap, dismissGap, readSite, removePiece, removeSource, setApproval, setManyApproval, setPriority, updatePiece } from "@/app/actions/knowledge";
import { addAnswer } from "@/app/actions/settings";
import { ReceptionistTabs } from "@/components/receptionist-tabs";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, btnSmall, input, label, panel, pill, segment, segmentItem } from "@/components/ui";
import { PageHeader } from "@/components/page";
import { dateLocale, ltr, type Locale, type Translate } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { rich } from "@/lib/i18n/rich";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("knowledge.title") };
}
// Reading a website takes a few seconds per page.
export const maxDuration = 60;

type Item = { id: string; question: string; answer: string; approved: boolean; category: string; source: string; source_id: string | null };
type Source = { id: string; kind: string; title: string; url: string | null; refreshed_at: string };

const day = (iso: string, locale: Locale) => new Date(iso).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric", year: "numeric" });
const pathOf = (address: string) => {
  try {
    const url = new URL(address);
    return `${url.pathname}${url.search}` || "/";
  } catch {
    return address;
  }
};

// Pieces are titled "Page title: heading". The page's own name is the part they share.
const pageName = (pieces: Item[], fallback: string) =>
  pieces.find((p) => p.question.includes(": "))?.question.split(": ")[0] ?? fallback;

function Status({ approved, t }: { approved: boolean; t: Translate }) {
  return <span className={approved ? pill.success : pill.warning}>{approved ? t("knowledge.approved") : t("knowledge.waiting")}</span>;
}

// One small form per decision, so every button works without scripts.
function Decide({ approve, text, fields, t }: { approve: boolean; text: string; fields: Record<string, string>; t: Translate }) {
  return (
    <form action={setApproval}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <input type="hidden" name="approve" value={approve ? "1" : "0"} />
      <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{text}</SubmitButton>
    </form>
  );
}

function Piece({ item, canEdit, title, t }: { item: Item; canEdit: boolean; title: "none" | "small" | "strong"; t: Translate }) {
  return (
    <li className="space-y-2 p-3">
      {title === "small" ? <div dir="auto" className="text-xs text-slate">{item.question}</div> : null}
      {title === "strong" ? <div dir="auto" className="text-sm font-medium">{item.question}</div> : null}
      <p dir="auto" className="whitespace-pre-line text-sm">{item.answer}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Status approved={item.approved} t={t} />
        {canEdit ? (
          <>
            <Decide t={t} approve={!item.approved} text={item.approved ? t("knowledge.withdraw") : t("knowledge.approve")} fields={{ piece: item.id }} />
            <form action={removePiece}>
              <input type="hidden" name="piece" value={item.id} />
              <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
            </form>
          </>
        ) : null}
      </div>
    </li>
  );
}

const PER_PAGE = 25;
type Tab = "all" | "questions" | "add";
type Status = "all" | "on" | "off";
type Kind = "all" | "faq" | "page" | "note";

export default async function Knowledge({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; read?: string; tab?: string; q?: string; status?: string; kind?: string; p?: string }>;
}) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  // Publish state (design v6): saved answers are in use once a real call has used this settings version.
  const rs = await loadReceptionistStatus(supabase, await loadSetup(supabase));
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const tab: Tab = sp.tab === "questions" || sp.tab === "add" ? sp.tab : "all";
  const status: Status = sp.status === "on" || sp.status === "off" ? sp.status : "all";
  const kind: Kind = sp.kind === "faq" || sp.kind === "page" || sp.kind === "note" ? sp.kind : "all";
  // Search words only: characters that mean something to the database filter are dropped.
  const q = (sp.q ?? "").replace(/[,()%*\\:"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const pageNo = Math.max(1, Math.min(200, Number(sp.p) || 1));

  let list = supabase
    .from("knowledge_items")
    .select("id, question, answer, approved, category, source, source_id", { count: "exact" })
    .order("approved", { ascending: true })
    .order("position")
    .range((pageNo - 1) * PER_PAGE, pageNo * PER_PAGE - 1);
  if (q) list = list.or(`question.ilike.%${q}%,answer.ilike.%${q}%`);
  if (status !== "all") list = list.eq("approved", status === "on");
  if (kind !== "all") list = list.eq("category", kind);

  const [gaps, sources, shown, onCount, offCount] = await Promise.all([
    supabase
      .from("knowledge_gaps")
      .select("id, question, times")
      .eq("status", "open")
      .order("times", { ascending: false })
      .order("last_asked_at", { ascending: false })
      .limit(30),
    supabase.from("knowledge_sources").select("id, kind, title, url, refreshed_at").order("created_at"),
    list,
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", true),
    supabase.from("knowledge_items").select("id", { count: "exact", head: true }).eq("approved", false),
  ]);
  const items = (shown.data ?? []) as Item[];
  const total = shown.count ?? items.length;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const live = onCount.count ?? 0;
  const off = offCount.count ?? 0;
  const waiting = gaps.data?.length ?? 0;
  const allSources = (sources.data ?? []) as Source[];
  const websites = allSources.filter((s) => s.kind === "website");
  const notes = allSources.filter((s) => s.kind === "note");
  // The add-tab sections still list a source's pieces by count, read separately and only there.
  const { data: piecesForSources } = tab === "add" && allSources.length
    ? await supabase.from("knowledge_items").select("id, question, answer, approved, category, source, source_id").not("source_id", "is", null).order("position").limit(2000)
    : { data: [] };
  const all = (piecesForSources ?? []) as Item[];
  const of = (source: Source) => all.filter((i) => i.source_id === source.id);
  const pagesRead = Number(sp.read);

  const link = (change: Partial<Record<"tab" | "q" | "status" | "kind" | "p", string>>) => {
    const next = { tab, q, status, kind, p: "1", ...change };
    const params = new URLSearchParams();
    if (next.tab !== "all") params.set("tab", next.tab);
    if (next.q) params.set("q", next.q);
    if (next.status !== "all") params.set("status", next.status);
    if (next.kind !== "all") params.set("kind", next.kind);
    if (next.p !== "1") params.set("p", next.p);
    const s = params.toString();
    return `/dashboard/knowledge${s ? `?${s}` : ""}`;
  };
  const here = link({ p: String(pageNo) });
  const kindName: Record<string, string> = { faq: t("kx.kind.faq"), page: t("kx.kind.page"), note: t("kx.kind.note"), schedule: t("kx.kind.schedule") };

  return (
    <div className="space-y-8">
      <FormError code={sp.error} locale={locale} />
      <div>
        <ReceptionistTabs />
        <PageHeader title={t("knowledge.title")}>{t("kx.intro")}</PageHeader>
        <p className="flex items-center gap-2 text-sm">
          <span aria-hidden className={`h-2 w-2 rounded-full ${!rs.facts.published ? "bg-neutral-400" : rs.applying ? "bg-warning" : "bg-teal-500"}`} />
          <span className="text-neutral-700">{!rs.facts.published ? t("status.v.draft") : rs.applying ? t("status.v.applying") : t("kx.inUse")}</span>
        </p>
        <div className="grid grid-cols-3 gap-3 sm:max-w-xl">
          <Link href={link({ tab: "all", status: "on" })} className="rounded-2xl bg-mint p-4 hover:-translate-y-0.5 transition-transform">
            <span className="block text-[13px] font-medium text-neutral-600">{t("kx.live")}</span>
            <span className="mt-1 block text-[1.6rem] font-medium tabular-nums">{live}</span>
          </Link>
          <Link href={link({ tab: "all", status: "off" })} className="rounded-2xl bg-canvas p-4 hover:-translate-y-0.5 transition-transform">
            <span className="block text-[13px] font-medium text-neutral-600">{t("kx.off")}</span>
            <span className="mt-1 block text-[1.6rem] font-medium tabular-nums">{off}</span>
          </Link>
          <Link href={link({ tab: "questions" })} className={`rounded-2xl p-4 hover:-translate-y-0.5 transition-transform ${waiting ? "bg-warning-subtle" : "bg-canvas"}`}>
            <span className="block text-[13px] font-medium text-neutral-600">{t("kx.unanswered")}</span>
            <span className="mt-1 block text-[1.6rem] font-medium tabular-nums">{waiting}</span>
          </Link>
        </div>
      </div>

      <nav aria-label={t("knowledge.title")} className={segment}>
        <Link href={link({ tab: "all" })} aria-current={tab === "all" ? "page" : undefined} className={segmentItem(tab === "all")}>{t("kx.tab.all")}</Link>
        <Link href={link({ tab: "questions" })} aria-current={tab === "questions" ? "page" : undefined} className={segmentItem(tab === "questions")}>
          {t("kx.tab.questions")}{waiting ? <span className="ms-2 rounded-full bg-warning px-1.5 text-xs text-white">{waiting}</span> : null}
        </Link>
        {canEdit ? <Link href={link({ tab: "add" })} aria-current={tab === "add" ? "page" : undefined} className={segmentItem(tab === "add")}>{t("kx.tab.add")}</Link> : null}
      </nav>

      {tab === "all" ? (
        <section aria-label={t("kx.tab.all")} className="space-y-4">
          <form action="/dashboard/knowledge" className="flex flex-wrap items-center gap-2">
            {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
            {kind !== "all" ? <input type="hidden" name="kind" value={kind} /> : null}
            <label htmlFor="kq" className="sr-only">{t("kx.search")}</label>
            <div className="relative min-w-64 flex-1">
              <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input id="kq" name="q" defaultValue={q} dir="auto" type="search" placeholder={t("kx.searchPlaceholder")} className={`${input} !rounded-full ps-12`} />
            </div>
            <button className={btn}>{t("kx.search")}</button>
            {q ? <Link href={link({ q: "" })} className={btnQuiet}>{t("kx.clear")}</Link> : null}
          </form>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {(["all", "on", "off"] as Status[]).map((s) => (
                <Link key={s} href={link({ status: s })} aria-current={status === s ? "true" : undefined} className={`${segmentItem(status === s)} !py-1.5 !text-sm`}>{t(`kx.status.${s}`)}</Link>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {(["all", "faq", "page", "note"] as Kind[]).map((k) => (
                <Link key={k} href={link({ kind: k })} aria-current={kind === k ? "true" : undefined} className={`${segmentItem(kind === k)} !py-1.5 !text-sm`}>{k === "all" ? t("kx.kind.all") : kindName[k]}</Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-600">
            <span>{q ? t("kx.foundFor", { n: total, q }) : t("kx.found", { n: total })}</span>
            {canEdit && items.length ? (
              <span className="flex flex-wrap gap-2">
                {[true, false].map((on) => (
                  <form key={String(on)} action={setManyApproval}>
                    {items.map((i) => <input key={i.id} type="hidden" name="piece" value={i.id} />)}
                    <input type="hidden" name="approve" value={on ? "1" : "0"} />
                    <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{on ? t("kx.allOn", { n: items.length }) : t("kx.allOff", { n: items.length })}</SubmitButton>
                  </form>
                ))}
              </span>
            ) : null}
          </div>

          {items.length ? (
            <ul className="rounded-2xl border border-line bg-white px-5">
              {items.map((item) => (
                <li key={item.id}>
                  <details id={`k-${item.id}`} className="hj-row group border-b border-line last:border-b-0">
                    <summary className="-mx-3 flex min-h-[4.5rem] cursor-pointer list-none items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 [&::-webkit-details-marker]:hidden">
                      <RowIcon name={item.category === "faq" ? "honest" : item.category === "page" ? "globe" : "digest"} tone={item.approved ? (item.category === "faq" ? "teal" : "ink") : "sand"} />
                      <span className="min-w-0 flex-1">
                        <span dir="auto" className="block truncate text-[16px] font-semibold text-ink">{item.question}</span>
                        <span dir="auto" className="block truncate text-sm text-neutral-600">{item.answer}</span>
                      </span>
                      <StateChip tone={item.approved ? "on" : "wait"}>{item.approved ? (item.category === "faq" ? `★ ${t("kx.main")}` : t("kx.isLive")) : t("kx.isOff")}</StateChip>
                      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-transform duration-200 group-open:rotate-90 rtl:-scale-x-100">
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
                      </span>
                    </summary>
                    <div className="hj-row-body space-y-4 pb-6 pt-1 sm:ps-14">
                      <p dir="auto" className="whitespace-pre-line text-[15px] leading-relaxed text-neutral-700">{item.answer}</p>
                      <p className="text-xs text-neutral-600">
                        {item.category === "faq" ? `★ ${t("kx.main")}` : kindName[item.category] ?? item.category}
                        {item.source && !item.source.startsWith("answered") ? <span dir="auto"> · {t("kx.from", { source: item.source })}</span> : null}
                      </p>
                      {canEdit ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                      <form action={setApproval}>
                        <input type="hidden" name="piece" value={item.id} />
                        <input type="hidden" name="approve" value={item.approved ? "0" : "1"} />
                        <SubmitButton className={item.approved ? btnSmall : `${btn} !h-9 !text-[13px]`} pendingText={t("common.saving")}>{item.approved ? t("kx.turnOff") : t("kx.turnOn")}</SubmitButton>
                      </form>
                      <form action={setPriority}>
                        <input type="hidden" name="piece" value={item.id} />
                        <input type="hidden" name="on" value={item.category === "faq" ? "0" : "1"} />
                        <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{item.category === "faq" ? t("kx.unmain") : t("kx.makeMain")}</SubmitButton>
                      </form>
                      <form action={removePiece} className="ms-auto">
                        <input type="hidden" name="piece" value={item.id} />
                        <SubmitButton className="h-9 rounded-full px-3 text-[13px] text-danger-text hover:bg-danger-subtle focus-visible:outline-2 focus-visible:outline-teal-600" pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                      </form>
                          </div>
                          <form action={updatePiece} className="grid gap-2 rounded-2xl bg-canvas p-4">
                          <input type="hidden" name="piece" value={item.id} />
                          <input type="hidden" name="back" value={here} />
                          <label className={label} htmlFor={`kq-${item.id}`}>{t("knowledge.question")}</label>
                          <input id={`kq-${item.id}`} name="question" dir="auto" defaultValue={item.question} required maxLength={300} className={input} />
                          <label className={label} htmlFor={`ka-${item.id}`}>{t("knowledge.answerLabel")}</label>
                          <textarea id={`ka-${item.id}`} name="answer" dir="auto" defaultValue={item.answer} required maxLength={4000} rows={5} className={input} />
                          <p className="text-xs text-neutral-600">{t("kx.editNote")}</p>
                          <div><SubmitButton className={btn} pendingText={t("common.saving")}>{t("kx.saveEdit")}</SubmitButton></div>
                        </form>
                        </>
                      ) : null}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`${panel} p-6 text-[15px] text-neutral-600`}>{q ? t("kx.noneFor", { q }) : t("kx.none")}</p>
          )}

          {pages > 1 ? (
            <nav aria-label={t("kx.pages")} className="flex items-center justify-center gap-3 pt-2">
              {pageNo > 1 ? <Link href={link({ p: String(pageNo - 1) })} className={btnQuiet}>{t("kx.prev")}</Link> : null}
              <span className="text-sm text-neutral-600">{t("kx.pageOf", { n: pageNo, total: pages })}</span>
              {pageNo < pages ? <Link href={link({ p: String(pageNo + 1) })} className={btnQuiet}>{t("kx.next")}</Link> : null}
            </nav>
          ) : null}
          <p className="text-xs text-neutral-500">{t("kx.minute")}</p>
        </section>
      ) : null}

      {tab === "questions" ? (
      <section id="questions">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{t("knowledge.questionsTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">{t("knowledge.questionsIntro")}</p>
        {gaps.data?.length ? (
          <ul className="mt-4 space-y-3">
            {gaps.data.map((gap) => (
              <li key={gap.id} className={`${panel} p-4`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div dir="auto" className="font-medium">{gap.question}</div>
                  <div className={`text-xs text-slate ${locale === "ar" ? "" : "font-mono"}`}>{gap.times === 1 ? t("knowledge.askedOne") : t("knowledge.askedMany", { n: gap.times })}</div>
                </div>
                {canEdit ? (
                  <div className="mt-3 flex flex-wrap items-start gap-2">
                    <form action={answerGap} className="flex min-w-64 flex-1 flex-wrap items-start gap-2">
                      <input type="hidden" name="gap" value={gap.id} />
                      <label htmlFor={`answer-${gap.id}`} className="sr-only">{t("knowledge.answerLabel")}</label>
                      <textarea dir="auto" id={`answer-${gap.id}`} name="answer" required maxLength={1000} rows={2} placeholder={t("knowledge.answerPlaceholder")} className={`${input} min-w-64 flex-1`} />
                      <SubmitButton className={btn} pendingText={t("common.saving")}>{t("knowledge.saveAnswer")}</SubmitButton>
                    </form>
                    <form action={dismissGap}>
                      <input type="hidden" name="gap" value={gap.id} />
                      <SubmitButton className={btnQuiet} pendingText={t("common.saving")}>{t("knowledge.notNeeded")}</SubmitButton>
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className={`${panel} mt-4 p-4 text-sm text-neutral-600`}>{t("knowledge.nothingWaiting")}</p>
        )}
      </section>

      ) : null}

      {tab === "add" && canEdit ? (
        <div className="space-y-12">
          <section id="answers">
            <h2 className="text-xl font-medium tracking-[-0.02em]">{t("knowledge.answersTitle")}</h2>
            <p className="mt-1 max-w-2xl text-sm text-neutral-600">{t("knowledge.answersIntro")}</p>
        {canEdit ? (
          <form action={addAnswer} className="mt-4 space-y-2">
            <label htmlFor="question" className={label}>{t("knowledge.question")}</label>
            <input id="question" dir="auto" name="question" required maxLength={300} placeholder={t("knowledge.questionPlaceholder")} className={input} />
            <label htmlFor="answer" className={label}>{t("knowledge.answerLabel")}</label>
            <textarea dir="auto" id="answer" name="answer" required maxLength={1000} rows={2} placeholder={t("knowledge.answerPlaceholder")} className={input} />
            <div className="flex flex-wrap gap-3 pt-1">
              <SubmitButton name="intent" value="approve" className={btn} pendingText={t("common.saving")}>{t("knowledge.saveApprove")}</SubmitButton>
              <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText={t("common.saving")}>{t("knowledge.saveDraft")}</SubmitButton>
            </div>
          </form>
        ) : null}
          </section>
      <section id="website">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{t("knowledge.websiteTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">{t("knowledge.websiteIntro")}</p>
        {pagesRead > 0 ? (
          <div className="mt-4">
            <Notice tone="ok">{pagesRead === 1 ? t("knowledge.readOne") : t("knowledge.readMany", { n: pagesRead })}</Notice>
          </div>
        ) : null}
        {canEdit ? (
          <form action={readSite} className="mt-4 space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1">
                <label htmlFor="url" className={label}>{t("knowledge.websiteAddress")}</label>
                <input id="url" name="url" dir="ltr" required maxLength={300} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="example.com" className={`${input} mt-1`} />
              </div>
              <SubmitButton className={btn} pendingText={t("knowledge.reading")}>{t("knowledge.readSite")}</SubmitButton>
            </div>
            <label className="flex items-start gap-2 text-sm text-neutral-700">
              <input type="checkbox" name="mine" required className="mt-1 h-4 w-4 accent-carbon" />
              <span>{t("knowledge.mine")}</span>
            </label>
            <p className="text-xs text-neutral-600">{t("knowledge.readingNote")}</p>
          </form>
        ) : null}

        {websites.map((source) => {
          const pieces = of(source);
          const pages = [...new Set(pieces.map((p) => p.source))];
          const done = pieces.filter((p) => p.approved).length;
          return (
            <div key={source.id} className={`${panel} mt-6`}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 p-4">
                <div className="min-w-0">
                  <div className="font-medium" dir="auto">{source.title}</div>
                  <div className="mt-0.5 break-all font-mono text-xs text-slate">{ltr(source.url ?? "")}</div>
                  <div className="mt-1 text-xs text-slate">
                    {t("knowledge.readOn", { date: day(source.refreshed_at, locale) })}{" "}
                    {rich(t("knowledge.piecesApproved"), {
                      done: <span className="font-mono">{done}</span>,
                      total: <span className="font-mono">{pieces.length}</span>,
                    })}
                  </div>
                </div>
                {canEdit ? (
                  <div className="flex flex-wrap gap-2">
                    <Decide t={t} approve text={t("knowledge.approveAll")} fields={{ source: source.id }} />
                    <Decide t={t} approve={false} text={t("knowledge.withdrawAll")} fields={{ source: source.id }} />
                    <form action={readSite}>
                      <input type="hidden" name="url" value={source.url ?? ""} />
                      <input type="hidden" name="mine" value="on" />
                      <SubmitButton className={btnSmall} pendingText={t("knowledge.readingShort")}>{t("knowledge.readAgain")}</SubmitButton>
                    </form>
                    <form action={removeSource}>
                      <input type="hidden" name="source" value={source.id} />
                      <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("common.remove")}</SubmitButton>
                    </form>
                  </div>
                ) : null}
              </div>
              <div className="divide-y divide-neutral-200">
                {pages.map((page) => {
                  const onPage = pieces.filter((p) => p.source === page);
                  const ok = onPage.filter((p) => p.approved).length;
                  return (
                    <details key={page} className="group">
                      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-4 text-sm hover:bg-neutral-25">
                        <span className="min-w-0">
                          <span className="font-medium" dir="auto">{pageName(onPage, source.title)}</span>
                          <span className="ms-2 break-all font-mono text-xs text-slate">{ltr(pathOf(page))}</span>
                        </span>
                        <span className={ok === onPage.length ? pill.success : ok ? pill.idle : pill.warning}>
                          {t("knowledge.pageApproved", { done: ok, total: onPage.length })}
                        </span>
                      </summary>
                      <div className="border-t border-neutral-200 bg-neutral-25">
                        {canEdit ? (
                          <div className="flex flex-wrap gap-2 px-3 pt-3">
                            <Decide t={t} approve text={t("knowledge.approvePage")} fields={{ source: source.id, page }} />
                            <Decide t={t} approve={false} text={t("knowledge.withdrawPage")} fields={{ source: source.id, page }} />
                          </div>
                        ) : null}
                        <ul className="divide-y divide-neutral-200">
                          {onPage.map((item) => <Piece key={item.id} item={item} canEdit={canEdit} title="small" t={t} />)}
                        </ul>
                      </div>
                    </details>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      <section id="notes">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{t("knowledge.notesTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">{t("knowledge.notesIntro")}</p>
        {canEdit ? (
          <form action={addNote} className="mt-4 space-y-2">
            <label htmlFor="note-title" className={label}>{t("knowledge.noteTitle")}</label>
            <input id="note-title" dir="auto" name="title" required maxLength={120} placeholder={t("knowledge.noteTitlePlaceholder")} className={input} />
            <label htmlFor="note-text" className={label}>{t("knowledge.noteText")}</label>
            <textarea dir="auto" id="note-text" name="text" required rows={5} maxLength={40000} className={input} />
            <div className="flex flex-wrap gap-3 pt-1">
              <SubmitButton name="intent" value="approve" className={btn} pendingText={t("common.saving")}>{t("knowledge.saveApprove")}</SubmitButton>
              <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText={t("common.saving")}>{t("knowledge.saveDraft")}</SubmitButton>
            </div>
          </form>
        ) : null}
        {notes.map((source) => {
          const pieces = of(source);
          return (
            <div key={source.id} className={`${panel} mt-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 p-4">
                <div className="font-medium" dir="auto">{source.title}</div>
                {canEdit ? (
                  <form action={removeSource}>
                    <input type="hidden" name="source" value={source.id} />
                    <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("knowledge.removeNote")}</SubmitButton>
                  </form>
                ) : null}
              </div>
              <p className="px-4 py-3 text-sm text-neutral-600">{t("kx.notePieces", { n: pieces.length })} <Link href={`/dashboard/knowledge?kind=note&q=${encodeURIComponent(source.title)}`} className="text-teal-800 underline underline-offset-2">{t("kx.seeThem")}</Link></p>
            </div>
          );
        })}
      </section>

        </div>
      ) : null}
    </div>
  );
}
