import Link from "next/link";
import { assignMessage, setMessageStatus } from "@/app/actions/settings";
import { loadMembers, type Member } from "@/lib/server/team";
import { CallBackOptions, type CallBackNumber } from "@/components/call-back";
import { Avatar } from "@/components/avatar";
import { EmptyState, PageHeader } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, link, pill, segment, segmentItem } from "@/components/ui";
import { isOverdue } from "@/lib/core/insights";
import { formatPhone, plausibleCallback } from "@/lib/core/phone";
import { dateLocale, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("messages.title") };
}

const VIEWS = [
  ["open", "messages.todo"],
  ["done", "messages.done"],
] as const;

const FILTERS = [
  ["all", "messages.f.all"],
  ["mine", "messages.f.mine"],
  ["urgent", "messages.f.urgent"],
  ["overdue", "messages.f.overdue"],
] as const;
type Filter = (typeof FILTERS)[number][0];

export default async function Messages({ searchParams }: { searchParams: Promise<{ show?: string; id?: string; f?: string }> }) {
  const params = await searchParams;
  const view = params.show === "done" ? "done" : "open";
  const filter: Filter = params.f === "urgent" || params.f === "overdue" || params.f === "mine" ? params.f : "all";
  const { supabase, org, user } = await requireOrg();
  const { t, locale } = await getT();
  const base = supabase
    .from("messages")
    .select("id, caller_name, callback_phone, callback_email, body, urgency, status, created_at, kind, call_id")
    .order("created_at", { ascending: false })
    .limit(100);
  const { data: rows } = await (view === "done" ? base.eq("status", "done") : base.neq("status", "done"));
  // Assignment (migration 0061) is read on its own, so the inbox still works before that migration.
  const ids = (rows ?? []).map((m) => m.id);
  const work = ids.length ? await supabase.from("messages").select("id, assigned_to").in("id", ids) : { data: [], error: null };
  const canAssign = !work.error;
  const assigned = new Map<string, string | null>((work.data ?? []).map((r) => [r.id as string, (r.assigned_to as string | null) ?? null]));
  // Filters narrow the open list on the page (at most 100 rows), so they never change what is stored.
  const data = (rows ?? []).filter((m) =>
    filter === "urgent" ? m.urgency === "urgent" : filter === "overdue" ? isOverdue(m) : filter === "mine" ? assigned.get(m.id) === user.id : true,
  );
  const members = canAssign ? await loadMembers(supabase, org.id) : [];
  const qs = (f: Filter) => {
    const q = new URLSearchParams();
    if (view === "done") q.set("show", "done");
    if (f !== "all") q.set("f", f);
    const str = q.toString();
    return str ? `/dashboard/messages?${str}` : "/dashboard/messages";
  };

  return (
    <div>
      <PageHeader title={t("messages.title")} actions={<a href="/dashboard/export/messages" className={btnSmall}>{t("common.downloadCsv")}</a>}>
        {t("messages.intro")}
      </PageHeader>
      <nav aria-label={t("messages.show")} className={`${segment} mb-5`}>
        {VIEWS.map(([key, name]) => (
          <Link
            key={key}
            href={key === "open" ? "/dashboard/messages" : "/dashboard/messages?show=done"}
            aria-current={key === view ? "page" : undefined}
            className={segmentItem(key === view)}
          >
            {t(name)}
          </Link>
        ))}
      </nav>
      {view === "open" && rows?.length ? (
        <nav aria-label={t("messages.f.label")} className="-mt-2 mb-5 flex flex-wrap gap-2">
          {FILTERS.filter(([key]) => key !== "mine" || canAssign).map(([key, name]) => (
            <Link key={key} href={qs(key)} aria-current={key === filter ? "true" : undefined} className={`${segmentItem(key === filter)} !h-11 text-sm`}>
              {t(name)}
            </Link>
          ))}
        </nav>
      ) : null}
      {!data.length && filter !== "all" ? (
        <EmptyState title={t("messages.f.noneTitle")} action={{ href: qs("all"), label: t("messages.f.showAll") }}>
          {t("messages.f.noneBody")}
        </EmptyState>
      ) : !data.length ? (
        view === "open" ? (
          <EmptyState title={t("messages.emptyTitle")} action={{ href: "/dashboard/settings/calls", label: t("messages.emptyAction") }}>
            {t("messages.emptyBody")}
          </EmptyState>
        ) : (
          <EmptyState title={t("messages.doneEmptyTitle")}>{t("messages.doneEmptyBody")}</EmptyState>
        )
      ) : (
        <MessageInbox data={data} view={view} picked={params.id} locale={locale} filter={filter} work={canAssign ? { assigned, members, me: user.id } : null} />
      )}
    </div>
  );
}

type Row = {
  id: string;
  caller_name: string | null;
  callback_phone: string | null;
  callback_email: string | null;
  body: string;
  urgency: string;
  status: string;
  created_at: string;
  kind: string | null;
  call_id: string | null;
};

// Direction F inbox: the list on the left, the open message on the right with three ways to call back.
type Work = { assigned: Map<string, string | null>; members: Member[]; me: string };

async function MessageInbox({ data, view, picked, locale, filter, work }: { data: Row[]; view: "open" | "done"; picked?: string; locale: "en" | "ar"; filter: Filter; work: Work | null }) {
  const { supabase } = await requireOrg();
  const { t } = await getT();
  const open = data.find((m) => m.id === picked) ?? data[0];
  const chosen = !!picked && open?.id === picked;
  const { data: call } = open?.call_id
    ? await supabase.from("calls").select("caller_e164").eq("id", open.call_id).maybeSingle()
    : { data: null };
  const callerId = (call?.caller_e164 as string | undefined) ?? null;
  const { data: events } = work && open
    ? await supabase.from("message_events").select("kind, actor_id, detail, created_at").eq("message_id", open.id).order("created_at").limit(50)
    : { data: null };
  const who = (id: string | null | undefined) => {
    if (!id || !work) return t("mx.someone");
    if (id === work.me) return t("mx.you");
    const m = work.members.find((x) => x.userId === id);
    return m?.email?.split("@")[0] ?? t("mx.teammate");
  };
  const owner = work && open ? work.assigned.get(open.id) ?? null : null;
  const numbers: CallBackNumber[] = [];
  if (open?.callback_phone) {
    numbers.push({
      value: open.callback_phone,
      shown: formatPhone(open.callback_phone),
      label: t("mx.gave"),
      warn: plausibleCallback(open.callback_phone) ? undefined : t("mx.looksWrong"),
      fromMessage: true,
    });
  }
  const same = (a: string, b: string) => a.replace(/\D/g, "").slice(-10) === b.replace(/\D/g, "").slice(-10);
  if (callerId && !(open?.callback_phone && same(open.callback_phone, callerId))) {
    numbers.push({ value: callerId, shown: formatPhone(callerId), label: t("mx.calledFrom"), fromMessage: false });
  }
  const href = (id: string) => `/dashboard/messages?${view === "done" ? "show=done&" : ""}${filter !== "all" ? `f=${filter}&` : ""}id=${id}`;
  const time = (iso: string) => new Date(iso).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  return (
    <div className="lg:grid lg:grid-cols-[22rem_1fr] lg:items-start lg:gap-5">
      <nav aria-label={t("mx.list")} className={`rounded-2xl border border-line bg-white lg:sticky lg:top-6 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto ${chosen ? "hidden lg:block" : ""}`}>
        <ul className="space-y-1 p-3">
          {data.map((m) => {
            const on = m.id === open?.id;
            return (
              <li key={m.id}>
                <Link
                  href={href(m.id)}
                  aria-current={on ? "true" : undefined}
                  className={`flex gap-3 rounded-2xl px-3 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-600 ${on ? "lg:bg-mint" : "hover:bg-[#f4f7f7]"}`}
                >
                  <Avatar name={m.caller_name} seed={m.callback_phone ?? m.id} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-medium" dir="auto">{m.caller_name || t("common.unknownCaller")}</span>
                      <time dateTime={m.created_at} className="shrink-0 text-xs text-neutral-600">{time(m.created_at)}</time>
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-sm text-neutral-600" dir="auto">{m.body}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {m.status === "new" ? <span className={pill.live}>{t("messages.new")}</span> : null}
                      {m.urgency === "urgent" ? <span className={pill.danger}>{t("common.urgent")}</span> : null}
                      {isOverdue(m) ? <span className={pill.warning}>{t("messages.overdue")}</span> : null}
                      {m.kind === "order" ? <span className={pill.idle}>{t("messages.order")}</span> : null}
                      {work?.assigned.get(m.id) ? <span className={pill.idle}>{work.assigned.get(m.id) === work.me ? t("mx.yours") : t("mx.taken")}</span> : null}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {open ? (
        <article className={`rounded-2xl border border-line bg-white p-5 sm:p-7 ${chosen ? "" : "hidden lg:block"}`}>
          {chosen ? <Link href={view === "done" ? "/dashboard/messages?show=done" : "/dashboard/messages"} className={`${btnSmall} mb-5 lg:hidden`}>{t("messages.title")}</Link> : null}
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar name={open.caller_name} seed={open.callback_phone ?? open.id} size="lg" />
              <div>
                <h2 className="text-[1.5rem] font-medium tracking-[-0.02em]" dir="auto">{open.caller_name || t("common.unknownCaller")}</h2>
                <time dateTime={open.created_at} className="text-sm text-neutral-600">{time(open.created_at)}</time>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {open.status === "new" ? <span className={pill.live}>{t("messages.new")}</span> : null}
              {open.urgency === "urgent" ? <span className={pill.danger}>{t("common.urgent")}</span> : null}
              {isOverdue(open) ? <span className={pill.warning}>{t("messages.overdue")}</span> : null}
            </div>
          </header>

          <p className="mt-5 rounded-2xl bg-canvas px-5 py-4 text-[1.1rem] leading-relaxed" dir="auto">{open.body}</p>
          {open.callback_email ? (
            <p className="mt-3 text-sm">
              <a href={`mailto:${open.callback_email}`} className={link} dir="ltr">{open.callback_email}</a>
            </p>
          ) : null}

          <section aria-labelledby="cb-title" className="mt-7">
            <h3 id="cb-title" className="mb-3 text-xl font-medium tracking-[-0.02em]">{t("mx.callBackTitle")}</h3>
            {numbers.length ? (
              <CallBackOptions numbers={numbers} messageId={open.id} locale={locale} />
            ) : open.callback_email ? (
              <a href={`mailto:${open.callback_email}`} className={btnSmall}>{t("messages.emailBack")}</a>
            ) : (
              <p className="text-[15px] text-neutral-600">{t("messages.noContactGiven")}</p>
            )}
          </section>

          {work ? (
            <section aria-labelledby="who-title" className="mt-7 flex flex-wrap items-end gap-3">
              <form action={assignMessage} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={open.id} />
                <label className="flex flex-col gap-1 text-sm font-medium" id="who-title">
                  {t("mx.handledBy")}
                  <select name="to" defaultValue={owner ?? ""} className="h-11 min-w-48 rounded-xl border border-[#768884] bg-white px-3 text-[15px]">
                    <option value="">{t("mx.anyone")}</option>
                    {work.members.map((m) => (
                      <option key={m.userId} value={m.userId}>{m.userId === work.me ? t("mx.meOption") : m.email ?? t("mx.teammate")}</option>
                    ))}
                  </select>
                </label>
                <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("mx.assign")}</SubmitButton>
              </form>
              {owner !== work.me ? (
                <form action={assignMessage}>
                  <input type="hidden" name="id" value={open.id} />
                  <input type="hidden" name="to" value={work.me} />
                  <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("mx.takeIt")}</SubmitButton>
                </form>
              ) : null}
            </section>
          ) : null}

          {events?.length ? (
            <section aria-labelledby="hist-title" className="mt-7">
              <h3 id="hist-title" className="mb-2 text-sm font-semibold">{t("mx.history")}</h3>
              <ol className="space-y-1.5 border-s border-line ps-4 text-sm text-neutral-600">
                {events.map((e, i) => (
                  <li key={i}>
                    <span className="text-ink">{t(`mx.ev.${e.kind}` as MessageKey, { who: who(e.actor_id as string), to: who(e.detail as string) })}</span>{" "}
                    <time dateTime={e.created_at as string}>{time(e.created_at as string)}</time>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-line pt-5">
            <form action={setMessageStatus} className="contents">
              <input type="hidden" name="id" value={open.id} />
              {open.status !== "done" ? (
                <SubmitButton name="status" value="done" className={btnSmall} pendingText={t("common.saving")}>{t("messages.markDone")}</SubmitButton>
              ) : (
                <SubmitButton name="status" value="seen" className={btnSmall} pendingText={t("common.saving")}>{t("messages.reopen")}</SubmitButton>
              )}
              {open.status === "new" ? (
                <SubmitButton name="status" value="seen" className="h-9 rounded-full px-3 text-[13px] text-neutral-600 hover:text-carbon focus-visible:outline-2 focus-visible:outline-teal-600" pendingText={t("common.saving")}>{t("messages.markSeen")}</SubmitButton>
              ) : null}
            </form>
            {open.call_id ? <Link href={`/dashboard/calls?id=${open.call_id}`} className={`${link} ms-auto text-sm`}>{t("mx.openCall")}</Link> : null}
          </div>
        </article>
      ) : (
        <p className="text-sm text-neutral-600">{t("mx.pick")}</p>
      )}
    </div>
  );
}
