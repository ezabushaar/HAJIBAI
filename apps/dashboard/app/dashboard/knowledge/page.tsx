import { groupQuestions } from "@/lib/core/lists";
import { addNote, answerGap, dismissGap, readSite, removePiece, removeSource, setApproval, setAutoRefresh } from "@/app/actions/knowledge";
import { changeNote } from "@/lib/core/site-change";
import { addAnswer } from "@/app/actions/settings";
import { ReceptionistTabs } from "@/components/receptionist-tabs";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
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
type Source = { id: string; kind: string; title: string; url: string | null; refreshed_at: string; auto_refresh?: boolean; last_change?: unknown };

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

export default async function Knowledge({ searchParams }: { searchParams: Promise<{ error?: string; read?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const [gaps, sources, items] = await Promise.all([
    supabase
      .from("knowledge_gaps")
      .select("id, question, times")
      .eq("status", "open")
      .order("times", { ascending: false })
      .order("last_asked_at", { ascending: false })
      .limit(200),
    supabase.from("knowledge_sources").select("id, kind, title, url, refreshed_at, auto_refresh, last_change").order("created_at"),
    supabase.from("knowledge_items").select("id, question, answer, approved, category, source, source_id").order("position").limit(600),
  ]);
  const groups = groupQuestions((gaps.data ?? []) as { id: string; question: string; times: number }[]).slice(0, 30);
  const all = (items.data ?? []) as Item[];
  const answers = all.filter((i) => !i.source_id);
  const of = (source: Source) => all.filter((i) => i.source_id === source.id);
  const websites = ((sources.data ?? []) as Source[]).filter((s) => s.kind === "website");
  const notes = ((sources.data ?? []) as Source[]).filter((s) => s.kind === "note");
  const approved = all.filter((i) => i.approved).length;
  const pagesRead = Number(sp.read);

  return (
    <div className="space-y-12">
      <FormError code={sp.error} locale={locale} />

      <section>
        <ReceptionistTabs />
        <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.025em] sm:text-[1.875rem]">{t("knowledge.title")}</h1>
        <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-neutral-600">
          {rich(t("knowledge.intro"), {
            approved: <span className="font-mono text-[13px] text-carbon">{approved}</span>,
            total: <span className="font-mono text-[13px] text-carbon">{all.length}</span>,
          })}
        </p>
      </section>

      <section id="questions">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{t("knowledge.questionsTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">{t("knowledge.questionsIntro")}</p>
        {groups.length ? (
          <ul className="mt-4 space-y-3">
            {groups.map(({ lead: gap, members, total }) => (
              <li key={gap.id} className={`${panel} p-4`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div dir="auto" className="font-medium">{gap.question}</div>
                  <div className={`text-xs text-slate ${locale === "ar" ? "" : "font-mono"}`}>{total === 1 ? t("knowledge.askedOne") : t("knowledge.askedMany", { n: total })}</div>
                </div>
                {members.length > 1 ? (
                  <p className="mt-1 text-sm text-neutral-600" dir="auto">
                    Also asked as: {members.slice(1, 6).map((m) => `"${m.question}"`).join(", ")}
                    {members.length > 6 ? `, and ${members.length - 6} more` : ""}
                  </p>
                ) : null}
                {canEdit ? (
                  <div className="mt-3 flex flex-wrap items-start gap-2">
                    <form action={answerGap} className="flex min-w-64 flex-1 flex-wrap items-start gap-2">
                      <input type="hidden" name="gap" value={gap.id} />
                      {members.slice(1).map((m) => <input key={m.id} type="hidden" name="also" value={m.id} />)}
                      <label htmlFor={`answer-${gap.id}`} className="sr-only">{t("knowledge.answerLabel")}</label>
                      <textarea dir="auto" id={`answer-${gap.id}`} name="answer" required maxLength={1000} rows={2} placeholder={t("knowledge.answerPlaceholder")} className={`${input} min-w-64 flex-1`} />
                      <SubmitButton className={btn} pendingText={t("common.saving")}>{t("knowledge.saveAnswer")}</SubmitButton>
                    </form>
                    <form action={dismissGap}>
                      {members.map((m) => <input key={m.id} type="hidden" name="gap" value={m.id} />)}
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
                    {source.auto_refresh === false ? " Weekly read is off." : " Read again weekly."}
                  </div>
                  {changeNote(source.last_change) ? (
                    <div className="mt-1 text-xs font-medium text-warning-text">{changeNote(source.last_change)}</div>
                  ) : null}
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
                    <form action={setAutoRefresh}>
                      <input type="hidden" name="source" value={source.id} />
                      <input type="hidden" name="on" value={source.auto_refresh === false ? "true" : "false"} />
                      <SubmitButton className={btnSmall} pendingText="Saving...">{source.auto_refresh === false ? "Read weekly" : "Stop weekly read"}</SubmitButton>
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
              <ul className="divide-y divide-neutral-200">
                {pieces.map((item) => <Piece key={item.id} item={item} canEdit={canEdit} title="none" t={t} />)}
              </ul>
            </div>
          );
        })}
      </section>

      <section id="answers">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{t("knowledge.answersTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">{t("knowledge.answersIntro")}</p>
        {answers.length ? (
          <ul className={`${panel} mt-4 divide-y divide-neutral-200`}>
            {answers.map((item) => <Piece key={item.id} item={item} canEdit={canEdit} title="strong" t={t} />)}
          </ul>
        ) : null}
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
    </div>
  );
}
