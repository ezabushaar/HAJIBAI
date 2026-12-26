import { requestPort } from "@/app/actions/porting";
import { FormError, SavedNote } from "@/components/notice";
import { PageHeader, Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, input, label, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("port.title") };
}

const STATUS_PILL: Record<string, string> = {
  requested: pill.idle,
  draft_created: pill.live,
  submitted: pill.live,
  ported: pill.success,
  rejected: pill.warning,
  cancelled: pill.idle,
};

// Bring an existing number: the business fills in what its current carrier needs, and the HAJIB team
// handles the move. Calls keep working by forwarding until the move is done.
export default async function PortPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const canEdit = canManage(org.role);
  const { data } = await supabase.from("port_requests").select("id, numbers, status, created_at").order("created_at", { ascending: false }).limit(10);
  const rows = (data ?? []) as Array<{ id: string; numbers: string[]; status: string; created_at: string }>;

  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title={t("port.title")}>{t("port.intro")}</PageHeader>
      {sp.error ? <FormError code={sp.error} locale={locale} /> : null}
      {sp.saved ? <SavedNote code={sp.saved} locale={locale} /> : null}

      {rows.length ? (
        <Section id="requests" title={t("port.requests")}>
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id} className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <span className="text-sm">
                  {r.numbers.map((n) => ltr(formatPhone(n))).join(", ")}
                  <span className="block text-xs text-neutral-500">{new Date(r.created_at).toLocaleDateString(dateLocale(locale))}</span>
                </span>
                <span className={STATUS_PILL[r.status] ?? pill.idle}>{t.maybe(`port.status.${r.status}`) ?? r.status}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {canEdit ? (
        <Section id="new" title={t("port.new")} intro={t("port.newIntro")}>
          <form action={requestPort} className={`${panel} space-y-4 p-4 sm:p-5`}>
            <div>
              <label htmlFor="pn" className={label}>{t("port.numbers")}</label>
              <textarea id="pn" name="numbers" dir="ltr" rows={2} required placeholder="(317) 555-0101" className={`${input} mt-1 w-full`} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pc" className={label}>{t("port.carrier")}</label>
                <input id="pc" name="carrier" maxLength={80} placeholder="AT&T, Verizon, Comcast…" className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="pa" className={label}>{t("port.accountName")}</label>
                <input id="pa" name="account_name" required maxLength={120} className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="pan" className={label}>{t("port.accountNumber")}</label>
                <input id="pan" name="account_number" dir="ltr" maxLength={60} className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="ppin" className={label}>{t("port.pin")}</label>
                <input id="ppin" name="pin" type="password" autoComplete="off" maxLength={40} className={`${input} mt-1 w-full`} />
              </div>
            </div>
            <div>
              <label htmlFor="psa" className={label}>{t("port.address")}</label>
              <input id="psa" name="service_address" required maxLength={300} className={`${input} mt-1 w-full`} />
            </div>
            <div>
              <label htmlFor="pby" className={label}>{t("port.authorizedBy")}</label>
              <input id="pby" name="authorized_by" required maxLength={120} className={`${input} mt-1 w-full`} />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="agree" required className="mt-1 h-4 w-4 accent-carbon" />
              {t("port.agree")}
            </label>
            <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("port.submit")}</SubmitButton>
          </form>
        </Section>
      ) : null}
    </div>
  );
}
