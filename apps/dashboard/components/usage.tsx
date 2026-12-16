import { Notice } from "@/components/notice";
import { panel } from "@/components/ui";
import { usageNotice, type UsageView } from "@/lib/core/usage";
import { dateLocale, translator, type Locale, type Translate } from "@/lib/i18n/messages";

const day = (iso: string, locale: Locale = "en") =>
  new Date(iso).toLocaleDateString(dateLocale(locale), { timeZone: "UTC", dateStyle: "long" });

// The same notice as usageNotice, in the user's language. English keeps the text from lib/core.
function noticeText(v: UsageView, english: string, locale: Locale, t: Translate) {
  if (locale === "en") return english;
  const vars = { used: v.usedMinutes, allow: v.allowanceMinutes ?? 0 };
  const renews = t("usage.renews", { date: day(v.periodEnd, locale) });
  const limited = v.atLimit !== "continue";
  if (v.state === "warning") {
    return [t("usage.warn", vars), limited ? t("usage.warnLimited") : t("usage.warnContinue"), renews].join(" ");
  }
  return [t("usage.over", vars), limited ? t("usage.overLimited") : t("usage.overContinue"), renews, limited ? t("usage.contactUs") : ""]
    .filter(Boolean)
    .join(" ");
}

// The 80% and 100% notice for the owner. Nothing below 80% or when no allowance is set.
export function UsageNotice({ usage, locale = "en" }: { usage: UsageView | null; locale?: Locale }) {
  const n = usageNotice(usage);
  return n && usage ? <Notice tone={n.tone}>{noticeText(usage, n.text, locale, translator(locale))}</Notice> : null;
}

// Minutes this period on the billing page.
export function UsagePanel({ usage, locale = "en" }: { usage: UsageView | null; locale?: Locale }) {
  if (!usage) return null;
  const t = translator(locale);
  const capped = usage.allowanceMinutes != null;
  const barColor = usage.state === "over" ? "bg-danger-text" : usage.state === "warning" ? "bg-warning" : "bg-carbon";
  return (
    <div className={`${panel} space-y-3 p-5`}>
      <div>
        <div className="text-sm text-neutral-600">{t("usage.title")}</div>
        <div className="mt-1 text-lg font-semibold">
          {capped
            ? t("usage.usedOf", { used: usage.usedMinutes, allow: usage.allowanceMinutes ?? 0 })
            : t("usage.used", { used: usage.usedMinutes })}
        </div>
        <p className="text-sm text-neutral-600">
          {t("usage.period", { start: day(usage.periodStart, locale), end: day(usage.periodEnd, locale) })}
          {usage.unfinished
            ? ` ${usage.unfinished === 1 ? t("usage.unfinishedOne") : t("usage.unfinishedMany", { n: usage.unfinished })}`
            : ""}
        </p>
      </div>
      {capped ? (
        <div
          className="flex h-2 overflow-hidden rounded-full bg-neutral-200"
          role="progressbar"
          aria-label={t("usage.barLabel")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={usage.bar}
        >
          <div className={barColor} style={{ width: `${usage.bar}%` }} />
        </div>
      ) : (
        <p className="text-sm text-neutral-600">{t("usage.noCap")}</p>
      )}
      <UsageNotice usage={usage} locale={locale} />
    </div>
  );
}

// The sidebar's plan card: minutes used this billing period, at a glance, linking to billing.
export function UsageMini({ usage, locale = "en" }: { usage: UsageView | null; locale?: Locale }) {
  if (!usage) return null;
  const t = translator(locale);
  const capped = usage.allowanceMinutes != null;
  const bar = usage.state === "over" ? "bg-danger-text" : usage.state === "warning" ? "bg-warning" : "bg-[linear-gradient(90deg,#00d4b4,#007a69)]";
  // Kept small on purpose: the sidebar menu must stay visible above it on tablets.
  return (
    <a
      href="/dashboard/billing"
      className="block rounded-2xl bg-[#e3f1ee] px-3 py-2.5 transition-colors hover:bg-[#d8ece7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-neutral-600">{t("usage.title")}</span>
        <span className="shrink-0 text-[13px] font-medium tabular-nums" dir="ltr" title={capped ? t("usage.usedOf", { used: usage.usedMinutes, allow: usage.allowanceMinutes ?? 0 }) : undefined}>
          {capped ? `${usage.usedMinutes} / ${usage.allowanceMinutes ?? 0}` : t("usage.used", { used: usage.usedMinutes })}
        </span>
      </div>
      {capped ? (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white" role="progressbar" aria-label={t("usage.barLabel")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={usage.bar}>
          <div className={`h-1.5 rounded-full ${bar}`} style={{ width: `${Math.max(usage.bar, usage.usedMinutes ? 3 : 0)}%` }} />
        </div>
      ) : null}
    </a>
  );
}
