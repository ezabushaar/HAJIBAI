import { OpenFromHash } from "@/components/open-from-hash";
import Link from "next/link";
import { addLocation, saveBranding, switchLocation } from "@/app/actions/locations";
import { loadBrand } from "@/lib/server/brand";
import { changeBusinessAddress } from "@/app/actions/phone";
import { TimezoneSelect } from "@/components/timezone-select";
import { FormError, SavedNote } from "@/components/notice";
import { PageHeader, LinkRow, SettingGroup, SettingRow } from "@/components/page";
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

  return (
    <div className="space-y-8">
      <PageHeader title={t("org.title")}>{t("org.intro")}</PageHeader>
      {sp.error || sp.saved ? (
        <div className="space-y-2">
          <FormError code={sp.error} locale={locale} />
          <SavedNote code={sp.saved} locale={locale} />
        </div>
      ) : null}

      <OpenFromHash />
      <SettingGroup title={t("org.g.business")}>
        <SettingRow id="address" icon="shield" iconTone="sand" title={t("org.address")} intro={t("org.addressIntro")} state={current ? addr(current) : t("org.addressNone")} tone={current ? (numbers.some((n) => n.e911_status === "failed") ? "wait" : "on") : "wait"}>
        <p className="text-[17px] font-medium" dir="auto">{current ? addr(current) : t("org.addressNone")}</p>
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
          <details className="mt-4" open>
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
        </SettingRow>
        <SettingRow id="locations" icon="store" iconTone="ink" title={t("loc.title")} intro={t("loc.intro")} state={locations.length > 1 ? t("org.s.locations", { n: locations.length }) : t("org.s.oneLocation")}>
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
        </SettingRow>
        {org.role === "owner" && brand?.root === org.id ? (
          <SettingRow id="branding" icon="smile" iconTone="ink" title={t("brand.title")} intro={t("brand.intro")} state={brand.brand_name || "HAJIB.AI"}>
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
          </SettingRow>
        ) : null}
      </SettingGroup>

      <SettingGroup title={t("org.g.settings")}>
        <LinkRow href="/dashboard/number" icon="phone" iconTone="teal" title={t("org.numbers")} state={numbers.length ? numbers.map((n) => ltr(formatPhone(n.e164))).join(", ") : t("org.numbersNone")} tone={numbers.length ? "on" : "wait"} />
        <LinkRow href="/dashboard/billing" icon="money" iconTone="sand" title={t("org.billing")} state={t("billing.title")} />
        <LinkRow href="/dashboard/settings/team" icon="crm" iconTone="ink" title={t("org.team")} state={t("org.teamCount", { n: String(members.length) })} />
        <LinkRow href="/dashboard/settings/notifications" icon="bell" iconTone="blue" title={t("org.notifications")} state={recipients.count ? t("org.notificationsCount", { n: String(recipients.count) }) : t("org.notificationsNone")} tone={recipients.count ? "on" : "wait"} />
        <LinkRow href="/dashboard/integrations" icon="plug" iconTone="blue" title={t("org.integrations")} state={t("org.integrationsIntro")} />
        <LinkRow href="/dashboard/account" icon="key" iconTone="ink" title={t("org.account")} state={t("org.accountIntro")} />
      </SettingGroup>



    </div>
  );
}
