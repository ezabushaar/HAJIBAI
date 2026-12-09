import Link from "next/link";
import { setMessageStatus } from "@/app/actions/settings";
import { AiCallButton } from "@/components/ai-call";
import { Avatar } from "@/components/avatar";
import { EmptyState, PageHeader } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, link, panel, pill, segment, segmentItem } from "@/components/ui";
import { isOverdue } from "@/lib/core/insights";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("messages.title") };
}

const VIEWS = [
  ["open", "messages.todo"],
  ["done", "messages.done"],
] as const;

export default async function Messages({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const view = (await searchParams).show === "done" ? "done" : "open";
  const { supabase } = await requireOrg();
  const { t, locale } = await getT();
  const base = supabase
    .from("messages")
    .select("id, caller_name, callback_phone, callback_email, body, urgency, status, created_at, kind")
    .order("created_at", { ascending: false })
    .limit(100);
  const { data } = await (view === "done" ? base.eq("status", "done") : base.neq("status", "done"));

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
      {!data?.length ? (
        view === "open" ? (
          <EmptyState title={t("messages.emptyTitle")} action={{ href: "/dashboard/settings/calls", label: t("messages.emptyAction") }}>
            {t("messages.emptyBody")}
          </EmptyState>
        ) : (
          <EmptyState title={t("messages.doneEmptyTitle")}>{t("messages.doneEmptyBody")}</EmptyState>
        )
      ) : (
        <ul className="space-y-3">
          {data.map((m) => {
            const phone = m.callback_phone ? ltr(formatPhone(m.callback_phone)) : null;
            return (
              <li key={m.id} id={`m-${m.id}`} className={`${panel} scroll-mt-4 p-4 sm:p-5 ${m.status === "new" ? "border-s-4 border-s-teal-500" : ""}`}>
                <div className="flex items-start gap-3">
                  <Avatar name={m.caller_name} seed={m.callback_phone ?? m.id} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold" dir="auto">{m.caller_name || t("common.unknownCaller")}</span>
                        {m.status === "new" ? <span className={pill.live}>{t("messages.new")}</span> : null}
                        {m.kind === "order" ? <span className={pill.live}>{t("messages.order")}</span> : null}
                        {m.urgency === "urgent" ? <span className={pill.danger}>{t("common.urgent")}</span> : null}
                        {isOverdue(m) ? <span className={pill.warning}>{t("messages.overdue")}</span> : null}
                      </div>
                      <time className="text-xs text-neutral-600" dateTime={m.created_at}>
                        {new Date(m.created_at).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                      </time>
                    </div>
                    {phone ? <div className="font-mono text-sm tabular-nums text-neutral-600">{phone}</div> : null}
                  </div>
                </div>
                <p className="mt-3 rounded-lg bg-neutral-50 px-4 py-3 text-[15px] leading-relaxed" dir="auto">{m.body}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    {m.callback_phone ? (
                      <a href={`/dashboard/dialer?to=${encodeURIComponent(m.callback_phone)}`} className={`${btn} h-8 px-3 text-[13px]`}>{t("call.callBack")}</a>
                    ) : m.callback_email ? (
                      <a href={`mailto:${m.callback_email}`} className={`${btn} h-8 px-3 text-[13px]`}>{t("messages.emailBack")}</a>
                    ) : (
                      <span className="text-sm text-neutral-600">{t("messages.noContactGiven")}</span>
                    )}
                    {m.callback_email && m.callback_phone ? <a href={`mailto:${m.callback_email}`} className={link + " self-center text-sm"} dir="ltr">{m.callback_email}</a> : null}
                  </div>
                  {m.callback_phone && m.status !== "done" ? (
                    <div className="w-full sm:w-auto">
                      <AiCallButton messageId={m.id} defaultPurpose="follow_up_message" locale={locale} />
                    </div>
                  ) : null}
                  <form action={setMessageStatus} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    {m.status === "new" ? <SubmitButton name="status" value="seen" className={btnSmall} pendingText={t("common.saving")}>{t("messages.markSeen")}</SubmitButton> : null}
                    {m.status !== "done" ? (
                      <SubmitButton name="status" value="done" className={btnSmall} pendingText={t("common.saving")}>{t("messages.markDone")}</SubmitButton>
                    ) : (
                      <SubmitButton name="status" value="seen" className={btnSmall} pendingText={t("common.saving")}>{t("messages.reopen")}</SubmitButton>
                    )}
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
