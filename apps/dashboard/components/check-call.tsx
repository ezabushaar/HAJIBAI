import { markChecked } from "@/app/actions/calls";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall } from "@/components/ui";
import { translator, type Locale } from "@/lib/i18n/messages";

// The banner on a call the receptionist asked the owner to check.
export function CheckCall({ id, reason, locale = "en" }: { id: string; reason: string; locale?: Locale }) {
  const t = translator(locale);
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-warning-subtle bg-warning-subtle px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-warning-text">{t("review.title")}</div>
        <p className="mt-0.5 text-sm text-warning-text" dir="auto">{reason}</p>
      </div>
      <form action={markChecked}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("review.done")}</SubmitButton>
      </form>
    </div>
  );
}
