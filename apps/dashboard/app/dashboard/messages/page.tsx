import Link from "next/link";
import { setMessageStatus } from "@/app/actions/settings";
import { EmptyState, PageHeader } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, link, panel, pill } from "@/components/ui";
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
    .select("id, caller_name, callback_phone, callback_email, body, urgency, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const { data } = await (view === "done" ? base.eq("status", "done") : base.neq("status", "done"));

  return (
    <div>
      <PageHeader title={t("messages.title")}>{t("messages.intro")}</PageHeader>
      <nav aria-label={t("messages.show")} className="mb-4 flex w-fit gap-1 rounded-md bg-neutral-100 p-1 text-sm">
        {VIEWS.map(([key, name]) => (
          <Link
            key={key}
            href={key === "open" ? "/dashboard/messages" : "/dashboard/messages?show=done"}
            aria-current={key === view ? "page" : undefined}
            className={`rounded px-3 py-1 focus-visible:outline-2 focus-visible:outline-teal-600 ${
              key === view ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-carbon"
            }`}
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
        <ul className={`${panel} divide-y divide-neutral-200`}>
          {data.map((m) => {
            const phone = m.callback_phone ? ltr(formatPhone(m.callback_phone)) : null;
            return (
              <li key={m.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {m.status === "new" ? <span aria-hidden className="h-2 w-2 rounded-full bg-teal-500" /> : null}
                    <span className="font-medium" dir="auto">{m.caller_name || t("common.unknownCaller")}</span>
                    {m.status === "new" ? <span className="sr-only">{t("messages.newMark")}</span> : null}
                    {m.urgency === "urgent" ? <span className={pill.danger}>{t("common.urgent")}</span> : null}
                  </div>
                  <time className="text-xs text-neutral-600" dateTime={m.created_at}>
                    {new Date(m.created_at).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </time>
                </div>
                <p className="mt-2 text-[15px]" dir="auto">{m.body}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-neutral-600">
                    {t("messages.callBack")}{" "}
                    {m.callback_phone ? (
                      <a href={`tel:${m.callback_phone}`} className={`${link} font-mono text-[13px] tabular-nums`}>{phone}</a>
                    ) : m.callback_email ? (
                      <a href={`mailto:${m.callback_email}`} className={link} dir="ltr">{m.callback_email}</a>
                    ) : (
                      t("messages.noContact")
                    )}
                  </p>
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
