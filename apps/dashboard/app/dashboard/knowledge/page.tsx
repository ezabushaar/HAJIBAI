import type { Metadata } from "next";
import { groupQuestions } from "@/lib/core/lists";
import { addNote, answerGap, dismissGap, readSite, removePiece, removeSource, setApproval, setAutoRefresh } from "@/app/actions/knowledge";
import { changeNote } from "@/lib/core/site-change";
import { addAnswer } from "@/app/actions/settings";
import { ReceptionistTabs } from "@/components/receptionist-tabs";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, btnSmall, input, label, panel, pill } from "@/components/ui";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Knowledge" };
// Reading a website takes a few seconds per page.
export const maxDuration = 60;

type Item = { id: string; question: string; answer: string; approved: boolean; category: string; source: string; source_id: string | null };
type Source = { id: string; kind: string; title: string; url: string | null; refreshed_at: string; auto_refresh?: boolean; last_change?: unknown };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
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

function Status({ approved }: { approved: boolean }) {
  return <span className={approved ? pill.success : pill.warning}>{approved ? "Approved" : "Waiting for you"}</span>;
}

// One small form per decision, so every button works without scripts.
function Decide({ approve, text, fields }: { approve: boolean; text: string; fields: Record<string, string> }) {
  return (
    <form action={setApproval}>
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <input type="hidden" name="approve" value={approve ? "1" : "0"} />
      <SubmitButton className={btnSmall} pendingText="Saving...">{text}</SubmitButton>
    </form>
  );
}

function Piece({ item, canEdit, title }: { item: Item; canEdit: boolean; title: "none" | "small" | "strong" }) {
  return (
    <li className="space-y-2 p-3">
      {title === "small" ? <div dir="auto" className="text-xs text-slate">{item.question}</div> : null}
      {title === "strong" ? <div dir="auto" className="text-sm font-medium">{item.question}</div> : null}
      <p dir="auto" className="whitespace-pre-line text-sm">{item.answer}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Status approved={item.approved} />
        {canEdit ? (
          <>
            <Decide approve={!item.approved} text={item.approved ? "Withdraw" : "Approve"} fields={{ piece: item.id }} />
            <form action={removePiece}>
              <input type="hidden" name="piece" value={item.id} />
              <SubmitButton className={btnSmall} pendingText="Removing...">Remove</SubmitButton>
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
      <FormError code={sp.error} />

      <section>
        <ReceptionistTabs />
        <h1 className="text-[1.625rem] font-semibold leading-tight tracking-[-0.025em] sm:text-[1.875rem]">Knowledge</h1>
        <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-neutral-600">
          Everything your receptionist may say comes from here, and only the approved parts. Right now{" "}
          <span className="font-mono text-[13px] text-carbon">{approved}</span> of{" "}
          <span className="font-mono text-[13px] text-carbon">{all.length}</span> pieces are approved.
        </p>
      </section>

      <section id="questions">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Questions callers asked</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">
          When a caller asks something that has no approved answer, the receptionist says it is not sure, offers to take a message, and the question lands here.
          Answer it once and the receptionist knows it from the next call.
        </p>
        {groups.length ? (
          <ul className="mt-4 space-y-3">
            {groups.map(({ lead: gap, members, total }) => (
              <li key={gap.id} className={`${panel} p-4`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div dir="auto" className="font-medium">{gap.question}</div>
                  <div className="font-mono text-xs text-slate">asked {total} {total === 1 ? "time" : "times"}</div>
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
                      <label htmlFor={`answer-${gap.id}`} className="sr-only">Answer</label>
                      <textarea dir="auto" id={`answer-${gap.id}`} name="answer" required maxLength={1000} rows={2} placeholder="The answer you want callers to hear" className={`${input} min-w-64 flex-1`} />
                      <SubmitButton className={btn} pendingText="Saving...">Save answer</SubmitButton>
                    </form>
                    <form action={dismissGap}>
                      {members.map((m) => <input key={m.id} type="hidden" name="gap" value={m.id} />)}
                      <SubmitButton className={btnQuiet} pendingText="Saving...">Not needed</SubmitButton>
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className={`${panel} mt-4 p-4 text-sm text-neutral-600`}>Nothing waiting. New questions appear here after calls.</p>
        )}
      </section>

      <section id="website">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Your website</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">
          Give the address and we read up to 8 pages of it: hours, location, services, prices, questions and answers. Nothing is used on a call until you approve it here.
        </p>
        {pagesRead > 0 ? (
          <div className="mt-4">
            <Notice tone="ok">We read {pagesRead} {pagesRead === 1 ? "page" : "pages"}. Look through the text below and approve what the receptionist may use.</Notice>
          </div>
        ) : null}
        {canEdit ? (
          <form action={readSite} className="mt-4 space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1">
                <label htmlFor="url" className={label}>Website address</label>
                <input id="url" name="url" required maxLength={300} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="example.com" className={`${input} mt-1`} />
              </div>
              <SubmitButton className={btn} pendingText="Reading your website...">Read my website</SubmitButton>
            </div>
            <label className="flex items-start gap-2 text-sm text-neutral-700">
              <input type="checkbox" name="mine" required className="mt-1 h-4 w-4 accent-carbon" />
              <span>This is my organization&apos;s website.</span>
            </label>
            <p className="text-xs text-neutral-600">Reading takes up to half a minute. We follow the rules a site sets for robots.</p>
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
                  <div className="font-medium">{source.title}</div>
                  <div className="mt-0.5 break-all font-mono text-xs text-slate">{source.url}</div>
                  <div className="mt-1 text-xs text-slate">
                    Read {day(source.refreshed_at)}. <span className="font-mono">{done}</span> of <span className="font-mono">{pieces.length}</span> pieces approved.
                    {source.auto_refresh === false ? " Weekly read is off." : " Read again weekly."}
                  </div>
                  {changeNote(source.last_change) ? (
                    <div className="mt-1 text-xs font-medium text-warning-text">{changeNote(source.last_change)}</div>
                  ) : null}
                </div>
                {canEdit ? (
                  <div className="flex flex-wrap gap-2">
                    <Decide approve text="Approve all" fields={{ source: source.id }} />
                    <Decide approve={false} text="Withdraw all" fields={{ source: source.id }} />
                    <form action={readSite}>
                      <input type="hidden" name="url" value={source.url ?? ""} />
                      <input type="hidden" name="mine" value="on" />
                      <SubmitButton className={btnSmall} pendingText="Reading...">Read again</SubmitButton>
                    </form>
                    <form action={setAutoRefresh}>
                      <input type="hidden" name="source" value={source.id} />
                      <input type="hidden" name="on" value={source.auto_refresh === false ? "true" : "false"} />
                      <SubmitButton className={btnSmall} pendingText="Saving...">{source.auto_refresh === false ? "Read weekly" : "Stop weekly read"}</SubmitButton>
                    </form>
                    <form action={removeSource}>
                      <input type="hidden" name="source" value={source.id} />
                      <SubmitButton className={btnSmall} pendingText="Removing...">Remove</SubmitButton>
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
                          <span className="font-medium">{pageName(onPage, source.title)}</span>
                          <span className="ml-2 break-all font-mono text-xs text-slate">{pathOf(page)}</span>
                        </span>
                        <span className={ok === onPage.length ? pill.success : ok ? pill.idle : pill.warning}>
                          {ok} of {onPage.length} approved
                        </span>
                      </summary>
                      <div className="border-t border-neutral-200 bg-neutral-25">
                        {canEdit ? (
                          <div className="flex flex-wrap gap-2 px-3 pt-3">
                            <Decide approve text="Approve this page" fields={{ source: source.id, page }} />
                            <Decide approve={false} text="Withdraw this page" fields={{ source: source.id, page }} />
                          </div>
                        ) : null}
                        <ul className="divide-y divide-neutral-200">
                          {onPage.map((item) => <Piece key={item.id} item={item} canEdit={canEdit} title="small" />)}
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
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Notes</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">Paste anything callers ask about that is not on your website: a price list, a returns policy, directions, how ordering works.</p>
        {canEdit ? (
          <form action={addNote} className="mt-4 space-y-2">
            <label htmlFor="note-title" className={label}>Title</label>
            <input id="note-title" dir="auto" name="title" required maxLength={120} placeholder="Returns policy" className={input} />
            <label htmlFor="note-text" className={label}>Text</label>
            <textarea dir="auto" id="note-text" name="text" required rows={5} maxLength={40000} className={input} />
            <div className="flex flex-wrap gap-3 pt-1">
              <SubmitButton name="intent" value="approve" className={btn} pendingText="Saving...">Save and approve</SubmitButton>
              <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText="Saving...">Save as draft</SubmitButton>
            </div>
          </form>
        ) : null}
        {notes.map((source) => {
          const pieces = of(source);
          return (
            <div key={source.id} className={`${panel} mt-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 p-4">
                <div className="font-medium">{source.title}</div>
                {canEdit ? (
                  <form action={removeSource}>
                    <input type="hidden" name="source" value={source.id} />
                    <SubmitButton className={btnSmall} pendingText="Removing...">Remove note</SubmitButton>
                  </form>
                ) : null}
              </div>
              <ul className="divide-y divide-neutral-200">
                {pieces.map((item) => <Piece key={item.id} item={item} canEdit={canEdit} title="none" />)}
              </ul>
            </div>
          );
        })}
      </section>

      <section id="answers">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Answers</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">A question and the exact answer you want given. These are checked first, before your website and notes.</p>
        {answers.length ? (
          <ul className={`${panel} mt-4 divide-y divide-neutral-200`}>
            {answers.map((item) => <Piece key={item.id} item={item} canEdit={canEdit} title="strong" />)}
          </ul>
        ) : null}
        {canEdit ? (
          <form action={addAnswer} className="mt-4 space-y-2">
            <label htmlFor="question" className={label}>Question</label>
            <input id="question" dir="auto" name="question" required maxLength={300} placeholder="Where are you located?" className={input} />
            <label htmlFor="answer" className={label}>Answer</label>
            <textarea dir="auto" id="answer" name="answer" required maxLength={1000} rows={2} placeholder="The answer you want callers to hear" className={input} />
            <div className="flex flex-wrap gap-3 pt-1">
              <SubmitButton name="intent" value="approve" className={btn} pendingText="Saving...">Save and approve</SubmitButton>
              <SubmitButton name="intent" value="draft" className={btnQuiet} pendingText="Saving...">Save as draft</SubmitButton>
            </div>
          </form>
        ) : null}
      </section>
    </div>
  );
}
