import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { addNote, deleteNote, mergeContacts, removeCaller, saveContact, setAiConsent, unmergeContact } from "@/app/actions/contacts";
import { AiCallButton } from "@/components/ai-call";
import { Avatar } from "@/components/avatar";
import { endedText } from "@/components/call-detail";
import { Notice, SavedNote } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, label, link, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { STAGES, stagePill } from "@/components/crm";
import { dateLocale, ltr, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("crm.contact") };
}

type Item = { at: string; kind: "call" | "message" | "note"; id: string; title: string; body: string; href?: string; mine?: boolean; urgent?: boolean };

// One contact: the card (stage, follow-up, labels), and everything that happened with them in one
// timeline: calls both ways, messages and orders they left, and the team's notes.
export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, org, user } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const { data: c } = await supabase.from("callers").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  // A merged number opens the contact it belongs to.
  if (c.merged_into) redirect(`/dashboard/contacts/${c.merged_into}`);
  const phone = c.e164 as string;
  const mergeReady = "merged_into" in c;
  const { data: mergedRows } = mergeReady
    ? await supabase.from("callers").select("id, e164, name").eq("merged_into", id).limit(10)
    : { data: [] };
  const merged = (mergedRows ?? []) as { id: string; e164: string; name: string }[];
  const phones = [phone, ...merged.map((m) => m.e164)];
  const noteIds = [id, ...merged.map((m) => m.id)];
  const [calls, msgs, notes, others] = await Promise.all([
    supabase.from("calls").select("id, started_at, duration_seconds, ended_reason, summary, direction, caller_e164").in("caller_e164", phones).order("started_at", { ascending: false }).limit(50),
    supabase.from("messages").select("id, body, urgency, status, created_at").in("callback_phone", phones).order("created_at", { ascending: false }).limit(50),
    supabase.from("contact_notes").select("id, body, author_id, created_at").in("caller_id", noteIds).order("created_at", { ascending: false }).limit(100),
    canEdit && mergeReady
      ? supabase.from("callers").select("id, e164, name, merged_into").neq("id", id).order("last_call_at", { ascending: false, nullsFirst: false }).limit(300)
      : Promise.resolve({ data: [] as { id: string; e164: string; name: string; merged_into: string | null }[] }),
  ]);
  const candidates = ((others.data ?? []) as { id: string; e164: string; name: string; merged_into: string | null }[]).filter((o) => !o.merged_into);
  const sameName = ((c.name as string) ?? "").trim().toLowerCase();
  candidates.sort((a, b) => Number((b.name ?? "").trim().toLowerCase() === sameName) - Number((a.name ?? "").trim().toLowerCase() === sameName));
  const crmReady = "stage" in c;
  const items: Item[] = [
    ...(calls.data ?? []).map((x) => ({
      at: x.started_at as string,
      kind: "call" as const,
      id: x.id as string,
      title: x.direction === "outbound" ? t("crm.callOut") : t("crm.callIn"),
      body: (x.summary as string) ?? endedText(x.ended_reason as string | null, t) ?? "",
      href: `/dashboard/calls?id=${x.id}`,
    })),
    ...(msgs.data ?? []).map((x) => ({
      at: x.created_at as string,
      kind: "message" as const,
      id: x.id as string,
      title: x.urgency === "urgent" ? t("crm.messageUrgent") : t("crm.message"),
      body: x.body as string,
      href: "/dashboard/messages",
      urgent: x.urgency === "urgent",
    })),
    ...(notes.data ?? []).map((x) => ({
      at: x.created_at as string,
      kind: "note" as const,
      id: x.id as string,
      title: x.author_id === user.id ? t("crm.noteYou") : t("crm.noteTeam"),
      body: x.body as string,
      mine: x.author_id === user.id,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const when = (iso: string) => new Date(iso).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const stage = (c.stage as string) ?? "new";
  const due = c.follow_up_on && (c.follow_up_on as string) <= new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/dashboard/contacts" className={`${link} inline-block text-sm`}>{t("crm.allContacts")}</Link>
      {sp.saved ? <SavedNote code={sp.saved} locale={locale} /> : null}
      {sp.error ? <Notice tone="bad">{t.maybe(`crm.error.${sp.error}` as MessageKey) ?? t("crm.error.failed")}</Notice> : null}
      {!crmReady ? <Notice>{t("crm.notReady")}</Notice> : null}

      <header className={`${panel} flex flex-wrap items-center gap-4 p-5`}>
        <Avatar name={c.name as string} seed={phone} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold tracking-[-0.02em]" dir="auto">{(c.name as string) || t("contacts.noName")}</h1>
          <div className="font-mono text-sm tabular-nums text-neutral-600">{phones.map((p) => ltr(formatPhone(p))).join("  ·  ")}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {crmReady ? <span className={stagePill[stage] ?? pill.idle}>{t(`crm.stage.${stage}` as MessageKey)}</span> : null}
            {c.follow_up_on ? (
              <span className={due ? pill.danger : pill.idle}>{t("crm.followUpOn", { date: new Date(`${c.follow_up_on}T12:00:00`).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric" }) })}</span>
            ) : null}
            {((c.labels as string[] | undefined) ?? []).map((l) => <span key={l} className={pill.idle} dir="auto">{l}</span>)}
            {c.ai_call_ok ? <span className={pill.live}>{t("contacts.aiOk")}</span> : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/dashboard/dialer?to=${encodeURIComponent(phone)}`} className={btn}>{t("contacts.call")}</Link>
          {/^\+[1-9]\d{6,14}$/.test(phone) ? <AiCallButton to={phone} locale={locale} /> : null}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section className={`${panel} p-5`} aria-labelledby="card-title">
          <h2 id="card-title" className="text-[17px] font-semibold tracking-[-0.015em]">{t("crm.details")}</h2>
          {canEdit ? (
            <form action={saveContact} className="mt-4 space-y-4">
              <input type="hidden" name="id" value={id} />
              <div>
                <label htmlFor="name" className={label}>{t("staff.name")}</label>
                <input id="name" name="name" dir="auto" maxLength={120} defaultValue={(c.name as string) ?? ""} className={`${input} mt-1`} />
              </div>
              {crmReady ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="stage" className={label}>{t("crm.stageLabel")}</label>
                      <select id="stage" name="stage" defaultValue={stage} className={`${input} mt-1`}>
                        {STAGES.map((s) => <option key={s} value={s}>{t(`crm.stage.${s}` as MessageKey)}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="follow_up_on" className={label}>{t("crm.followUp")}</label>
                      <input id="follow_up_on" name="follow_up_on" type="date" defaultValue={(c.follow_up_on as string) ?? ""} className={`${input} mt-1`} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="email" className={label}>{t("crm.email")}</label>
                    <input id="email" name="email" type="email" dir="ltr" maxLength={254} defaultValue={(c.email as string) ?? ""} className={`${input} mt-1`} />
                  </div>
                  <div>
                    <label htmlFor="company" className={label}>{t("crm.company")}</label>
                    <input id="company" name="company" dir="auto" maxLength={120} defaultValue={(c.company as string) ?? ""} className={`${input} mt-1`} />
                  </div>
                  <div>
                    <label htmlFor="labels" className={label}>{t("crm.labels")}</label>
                    <input id="labels" name="labels" dir="auto" maxLength={400} defaultValue={((c.labels as string[]) ?? []).join(", ")} placeholder={t("crm.labelsPlaceholder")} className={`${input} mt-1`} />
                  </div>
                </>
              ) : null}
              <div>
                <label htmlFor="notes" className={label}>{t("crm.about")}</label>
                <textarea id="notes" name="notes" dir="auto" rows={3} maxLength={1000} defaultValue={(c.notes as string) ?? ""} placeholder={t("contacts.notesPlaceholder")} className={`${input} mt-1`} />
                <p className="mt-1 text-xs text-neutral-600">{t("crm.aboutHelp")}</p>
              </div>
              <SubmitButton className={btn} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
            </form>
          ) : (
            <dl className="mt-3 space-y-2 text-sm">
              {c.email ? <div><dt className="text-neutral-500">{t("crm.email")}</dt><dd dir="ltr">{c.email as string}</dd></div> : null}
              {c.company ? <div><dt className="text-neutral-500">{t("crm.company")}</dt><dd dir="auto">{c.company as string}</dd></div> : null}
              {c.notes ? <div><dt className="text-neutral-500">{t("crm.about")}</dt><dd dir="auto">{c.notes as string}</dd></div> : null}
            </dl>
          )}
          {canEdit ? (
            <div className="mt-6 space-y-3 border-t border-neutral-200 pt-4">
              <form action={setAiConsent}>
                <input type="hidden" name="e164" value={phone} />
                <input type="hidden" name="ok" value={c.ai_call_ok ? "0" : "1"} />
                <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{c.ai_call_ok ? t("contacts.aiOkOff") : t("contacts.aiOkOn")}</SubmitButton>
                <p className="mt-1 text-xs text-neutral-600">{t("contacts.aiOkHelp")}</p>
              </form>
              {mergeReady ? (
                <details className="group" open={merged.length > 0}>
                  <summary className={`${btnSmall} cursor-pointer list-none`}>{t("merge.title")}</summary>
                  <div className="hj-row-body mt-2 space-y-3">
                    <p className="text-xs text-neutral-600">{t("merge.help")}</p>
                    {merged.length ? (
                      <ul className="space-y-2">
                        {merged.map((m) => (
                          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2 text-sm">
                            <span dir="ltr" className="font-mono tabular-nums">{formatPhone(m.e164)}</span>
                            <form action={unmergeContact}>
                              <input type="hidden" name="id" value={m.id} />
                              <input type="hidden" name="back" value={id} />
                              <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("merge.undo")}</SubmitButton>
                            </form>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {candidates.length ? (
                      <form action={mergeContacts} className="space-y-2">
                        <input type="hidden" name="keep" value={id} />
                        <div>
                          <label htmlFor="merge-dup" className={label}>{t("merge.pick")}</label>
                          <select id="merge-dup" name="dup" required className={`${input} mt-1`}>
                            {candidates.map((o) => (
                              <option key={o.id} value={o.id}>{`${o.name || t("contacts.noName")}, ${formatPhone(o.e164)}`}</option>
                            ))}
                          </select>
                        </div>
                        <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("merge.go")}</SubmitButton>
                      </form>
                    ) : null}
                  </div>
                </details>
              ) : null}
              <form action={removeCaller}>
                <input type="hidden" name="id" value={id} />
                <button className="text-xs text-danger-text underline-offset-2 hover:underline">{t("contacts.remove")}</button>
              </form>
            </div>
          ) : null}
        </section>

        <section id="timeline" className={`${panel} p-5`} aria-labelledby="tl-title">
          <h2 id="tl-title" className="text-[17px] font-semibold tracking-[-0.015em]">{t("crm.timeline")}</h2>
          <form action={addNote} className="mt-4 flex flex-col gap-2">
            <input type="hidden" name="caller_id" value={id} />
            <label htmlFor="note" className="sr-only">{t("crm.addNote")}</label>
            <textarea id="note" name="body" dir="auto" rows={2} maxLength={2000} required placeholder={t("crm.notePlaceholder")} className={input} />
            <SubmitButton className={`${btnSmall} self-end`} pendingText={t("common.saving")}>{t("crm.addNote")}</SubmitButton>
          </form>
          {items.length ? (
            <ol className="relative mt-5 space-y-4 border-s border-neutral-200 ps-5">
              {items.map((it) => (
                <li key={`${it.kind}-${it.id}`} className="relative">
                  <span
                    aria-hidden
                    className={`absolute -start-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${it.kind === "call" ? "bg-carbon" : it.kind === "message" ? (it.urgent ? "bg-danger" : "bg-teal-500") : "bg-neutral-400"}`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-neutral-500">
                    <span className="font-medium text-carbon">{it.href ? <Link href={it.href} className="hover:underline">{it.title}</Link> : it.title}</span>
                    <time dateTime={it.at}>{when(it.at)}</time>
                  </div>
                  {it.body ? <p className="mt-0.5 text-sm text-neutral-700" dir="auto">{it.body}</p> : null}
                  {it.kind === "note" && (it.mine || canEdit) ? (
                    <form action={deleteNote}>
                      <input type="hidden" name="caller_id" value={id} />
                      <input type="hidden" name="note_id" value={it.id} />
                      <button className="mt-1 text-xs text-neutral-500 hover:text-danger-text">{t("crm.deleteNote")}</button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-sm text-neutral-600">{t("crm.nothingYet")}</p>
          )}
        </section>
      </div>
    </div>
  );
}
