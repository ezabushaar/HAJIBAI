import Link from "next/link";
import { addLocation, saveBranding, switchLocation } from "@/app/actions/locations";
import { loadBrand } from "@/lib/server/brand";
import { changeBusinessAddress } from "@/app/actions/phone";
import { TimezoneSelect } from "@/components/timezone-select";
import { FormError, SavedNote } from "@/components/notice";
import { PageHeader } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, label, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { loadMembers } from "@/lib/server/team";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("org.title") };
}

type Loc = { id: string; street: string; detail: string; city: string; state: string; postal: string };
const E911_TONE: Record<string, string> = { registered: pill.success, pending: pill.warning, failed: pill.danger, none: pill.idle, removing: pill.idle };

// The organization's Settings home: one card per area, each with its state in a line and one way
// in. The business address (used for 911) is changed right here, in one step.
export default async function OrgSettings({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const manager = canManage(org.role);
  const [nums, locs, members, recipients] = await Promise.all([
    supabase.from("phone_numbers").select("e164, e911_status, e911_location_id, e911_detail").order("e164"),
    supabase.from("emergency_locations").select("id, street, detail, city, state, postal").is("owned_by", null),
    loadMembers(supabase, org.id).catch(() => []),
    supabase.from("notification_recipients").select("id", { count: "exact", head: true }).eq("enabled", true),
  ]);
  const numbers = (nums.data ?? []) as Array<{ e164: string; e911_status: string; e911_location_id: string | null; e911_detail: string | null }>;
  const places = (locs.data ?? []) as Loc[];
  const current = places.find((l) => l.id === numbers[0]?.e911_location_id) ?? null;
  const addr = (l: Loc) => [l.street, l.detail, `${l.city}, ${l.state} ${l.postal}`].filter(Boolean).join(", ");
  const field = (name: string, text: string, value: string, opts: Record<string, unknown> = {}) => (
    <label className="block">
      <span className={label}>{text}</span>
      <input name={name} defaultValue={value} className={`${input} mt-1`} {...opts} />
    </label>
  );
  const { data: myLocs } = await supabase.rpc("my_locations");
  const brand = await loadBrand(org.id);
  const locations = ((myLocs ?? []) as Array<{ id: string; name: string; role: string }>).slice(0, 25);
  const card = (title: string, line: React.ReactNode, href: string, cta = t("org.open")) => (
    <div className={`${panel} flex flex-col gap-3 p-5`}>
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="flex-1 text-[15px] leading-relaxed text-neutral-600">{line}</div>
      <Link href={href} className={`${btnSmall} w-fit`}>{cta}</Link>
    </div>
  );

  return (
    <div className="space-y-8">
      <PageHeader title={t("org.title")}>{t("org.intro")}</PageHeader>
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      <section id="address" className={`${panel} scroll-mt-20 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{t("org.address")}</h2>
            <p className="mt-1 text-sm text-neutral-600">{t("org.addressIntro")}</p>
          </div>
        </div>
        <p className="mt-4 text-[17px] font-medium" dir="auto">{current ? addr(current) : t("org.addressNone")}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {numbers.map((n) => (
            <li key={n.e164} className={E911_TONE[n.e911_status] ?? pill.idle}>
              {t("org.e911", { number: ltr(formatPhone(n.e164)), status: t.maybe(`phoneSet.carrier.${n.e911_status}`) ?? n.e911_status })}
            </li>
          ))}
        </ul>
        {numbers
          .filter((n) => n.e911_status === "failed" && n.e911_detail)
          .map((n) => (
            <p key={`d-${n.e164}`} className="mt-2 text-sm text-red-700" dir="auto">
              {ltr(formatPhone(n.e164))}: {n.e911_detail}
            </p>
          ))}
        {manager ? (
          <details className="mt-4" open={!current}>
            <summary className={`${btnSmall} w-fit cursor-pointer list-none`}>{t("org.change")}</summary>
            <form action={changeBusinessAddress} className="mt-4 grid gap-3 sm:grid-cols-2">
              {field("street", t("phone.street"), current?.street ?? "", { required: true, maxLength: 120, autoComplete: "address-line1" })}
              {field("detail", t("phone.detail"), current?.detail ?? "", { maxLength: 60, autoComplete: "address-line2" })}
              {field("city", t("phone.city"), current?.city ?? "", { required: true, maxLength: 60, autoComplete: "address-level2" })}
              <div className="grid grid-cols-2 gap-3">
                {field("state", t("phone.state"), current?.state ?? "", { required: true, maxLength: 2, pattern: "[A-Za-z]{2}", placeholder: "IN", autoComplete: "address-level1" })}
                {field("postal", t("phone.postal"), current?.postal ?? "", { required: true, inputMode: "numeric", pattern: "[0-9]{5}(-[0-9]{4})?", autoComplete: "postal-code" })}
              </div>
              <div className="sm:col-span-2">
                <SubmitButton className={btn} pendingText={t("common.saving")}>{t("org.saveAddress")}</SubmitButton>
              </div>
            </form>
          </details>
        ) : null}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {card(
          t("org.numbers"),
          numbers.length ? numbers.map((n) => <span key={n.e164} className="me-3 font-medium text-carbon">{ltr(formatPhone(n.e164))}</span>) : t("org.numbersNone"),
          "/dashboard/number",
          t("org.manage"),
        )}
        {card(t("org.billing"), t("billing.title"), "/dashboard/billing", t("org.manage"))}
        {card(t("org.team"), t("org.teamCount", { n: String(members.length) }), "/dashboard/settings/team", t("org.manage"))}
        {card(
          t("org.notifications"),
          recipients.count ? t("org.notificationsCount", { n: String(recipients.count) }) : t("org.notificationsNone"),
          "/dashboard/settings/notifications",
        )}
        {card(t("org.integrations"), t("org.integrationsIntro"), "/dashboard/integrations")}
        {card(t("org.account"), t("org.accountIntro"), "/dashboard/account")}
      </div>

      <section id="locations" className={`${panel} space-y-4 p-5`}>
        <div>
          <h2 className="text-lg font-semibold">{t("loc.title")}</h2>
          <p className="text-sm text-neutral-600">{t("loc.intro")}</p>
        </div>
        {locations.length > 1 ? (
          <ul className="space-y-2">
            {locations.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 px-3 py-2">
                <span className="font-medium" dir="auto">{l.name}</span>
                {l.id === org.id ? (
                  <span className={pill.success}>{t("loc.viewing")}</span>
                ) : (
                  <form action={switchLocation}>
                    <input type="hidden" name="id" value={l.id} />
                    <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("loc.switch")}</SubmitButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        ) : null}
        {org.role === "owner" ? (
          <details>
            <summary className={`${btnSmall} w-fit cursor-pointer list-none`}>+ {t("loc.add")}</summary>
            <form action={addLocation} className="mt-3 max-w-md space-y-3">
              <div>
                <label htmlFor="loc-name" className={label}>{t("loc.name")}</label>
                <input id="loc-name" name="name" required minLength={2} maxLength={80} dir="auto" className={`${input} mt-1 w-full`} />
              </div>
              <div>
                <label htmlFor="loc-tz" className={label}>{t("loc.timezone")}</label>
                <TimezoneSelect zones={Intl.supportedValuesOf("timeZone")} className={`${input} mt-1 w-full`} />
              </div>
              <p className="text-xs text-neutral-600">{t("loc.note")}</p>
              <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("loc.create")}</SubmitButton>
            </form>
          </details>
        ) : null}
      </section>

      {org.role === "owner" && brand?.root === org.id ? (
        <section id="branding" className={`${panel} space-y-4 p-5`}>
          <div>
            <h2 className="text-lg font-semibold">{t("brand.title")}</h2>
            <p className="text-sm text-neutral-600">{t("brand.intro")}</p>
          </div>
          <form action={saveBranding} className="flex max-w-xl flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <label htmlFor="brand-name" className={label}>{t("brand.name")}</label>
              <input id="brand-name" name="brand_name" maxLength={40} defaultValue={brand.brand_name ?? ""} placeholder="HAJIB.AI" dir="auto" className={`${input} mt-1 w-full`} />
            </div>
            <div>
              <label htmlFor="brand-color" className={label}>{t("brand.color")}</label>
              <input id="brand-color" name="brand_color" type="color" defaultValue={brand.brand_color ?? "#00a38a"} className="mt-1 h-10 w-16 rounded-lg border border-neutral-300" />
            </div>
            <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("common.save")}</SubmitButton>
          </form>
        </section>
      ) : null}
    </div>
  );
}
