import { addBusinessLocation, removeLine, saveLine, saveMyLine, savePhoneSettings, setNumberLocation } from "@/app/actions/phone";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page";
import Link from "next/link";
import { btn, btnQuiet, btnSmall, input, label, link, panel, pill } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { companyNumber, E911_NOTICE_VERSION, locationText, type Line, type Location } from "@/lib/core/phone-system";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { e911ProvisioningOn } from "@/lib/server/phone";
import { loadMembers } from "@/lib/server/team";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("phoneSet.title") };
}

const CARRIER_TONE: Record<string, string> = {
  registered: pill.success,
  pending: pill.live,
  removing: pill.live,
  failed: pill.danger,
  none: pill.idle,
};

// Lines, extensions, direct numbers and 911 for the whole team. Everyone sees their own line; owners
// and admins also set up lines, 911 addresses and who is told when 911 is dialed.
export default async function PhoneSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, org, user } = await requireOrg();
  const { t } = await getT();
  const admin = canManage(org.role);
  const [{ data: lines }, { data: numbers }, { data: locations }, { data: settings }, { data: notices }, members] = await Promise.all([
    supabase.from("team_lines").select("*").eq("organization_id", org.id).order("extension"),
    supabase.from("phone_numbers").select("e164, created_at, e911_location_id, e911_status, e911_detail").eq("organization_id", org.id).order("created_at"),
    supabase.from("emergency_locations").select("*").eq("organization_id", org.id).order("created_at"),
    supabase.from("phone_settings").select("*").eq("organization_id", org.id).maybeSingle(),
    supabase.from("e911_notices").select("user_id").eq("organization_id", org.id).eq("version", E911_NOTICE_VERSION),
    admin ? loadMembers(supabase, org.id) : Promise.resolve([]),
  ]);
  const allLines = (lines ?? []) as Line[];
  const mine = allLines.find((l) => l.user_id === user.id);
  const nums = (numbers ?? []) as Array<{ e164: string; created_at: string; e911_location_id: string | null; e911_status: string; e911_detail: string | null }>;
  const business = ((locations ?? []) as Location[]).filter((l) => !l.owned_by);
  const company = companyNumber(nums, allLines);
  const usedDirect = new Set(allLines.map((l) => l.direct_e164).filter(Boolean));
  const accepted = new Set((notices ?? []).map((n) => n.user_id as string));
  const field = (name: string, text: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className={label}>{text}</span>
      <input name={name} className={`${input} mt-1`} {...extra} />
    </label>
  );

  return (
    <section className="space-y-8">
      <PageHeader title={t("phoneSet.title")}>{t("phoneSet.intro")}</PageHeader>
      {sp.saved ? <Notice tone="ok">{t("phoneSet.saved")}</Notice> : null}
      {sp.error ? <Notice tone="warn">{t("phoneSet.error")}</Notice> : null}

      {mine ? (
        <form action={saveMyLine} className={`${panel} space-y-4 p-5`}>
          <h2 className="font-semibold">{t("phoneSet.mine")}: {t("phone.ext", { ext: mine.extension })}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("cell", t("phoneSet.cell"), { type: "tel", dir: "ltr", defaultValue: mine.cell_e164 ? formatPhone(mine.cell_e164) : "", autoComplete: "tel" })}
            <label className="block">
              <span className={label}>{t("phoneSet.callerId")}</span>
              <select name="caller_id" defaultValue={mine.caller_id} className={`${input} mt-1`}>
                <option value="company">{t("phone.callerCompany", { number: company ? formatPhone(company) : "" })}</option>
                {mine.direct_e164 ? <option value="direct">{t("phone.callerDirect", { number: formatPhone(mine.direct_e164) })}</option> : null}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="ring_browser" defaultChecked={mine.ring_browser} />{t("phoneSet.ringBrowser")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="ring_cell" defaultChecked={mine.ring_cell} />{t("phoneSet.ringCell")}</label>
          </div>
          <button className={btn}>{t("phoneSet.saveMine")}</button>
        </form>
      ) : null}

      {admin ? (
        <>
          <div id="lines" className={`${panel} p-5`}>
            <h2 className="font-semibold">{t("phoneSet.lines")}</h2>
            <p className="mt-1 text-sm text-neutral-600">{t("phoneSet.extHint")}</p>
            <ul className="mt-4 space-y-4">
              {members.map((m) => {
                const l = allLines.find((x) => x.user_id === m.userId);
                return (
                  <li key={m.userId} className="rounded-xl border border-neutral-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium" dir="auto">{m.email ?? m.userId.slice(0, 8)}</span>
                      <span className="flex items-center gap-2 text-xs text-slate">
                        {l ? t("phone.ext", { ext: l.extension }) : t("phoneSet.noLine")}
                        <span className={accepted.has(m.userId) ? pill.success : pill.idle}>
                          {t("phoneSet.notices")}: {t(accepted.has(m.userId) ? "phoneSet.noticeYes" : "phoneSet.noticeNo")}
                        </span>
                      </span>
                    </div>
                    <form action={saveLine} className="mt-3 grid gap-3 sm:grid-cols-[7rem_1fr_1fr]">
                      <input type="hidden" name="user" value={m.userId} />
                      {field("extension", t("phoneSet.extension"), { required: true, inputMode: "numeric", pattern: "[1-8][0-9]{2,4}", defaultValue: l?.extension ?? "", dir: "ltr" })}
                      {field("name", t("phoneSet.name"), { required: true, maxLength: 60, defaultValue: l?.display_name ?? "", dir: "auto" })}
                      <label className="block">
                        <span className={label}>{t("phoneSet.direct")}</span>
                        <select name="direct" defaultValue={l?.direct_e164 ?? ""} className={`${input} mt-1`}>
                          <option value="">{t("phoneSet.noDirect")}</option>
                          {nums
                            .filter((n) => n.e164 !== company && (!usedDirect.has(n.e164) || n.e164 === l?.direct_e164))
                            .map((n) => <option key={n.e164} value={n.e164}>{formatPhone(n.e164)}</option>)}
                        </select>
                      </label>
                      <div className="flex flex-wrap items-center gap-4 text-sm sm:col-span-3">
                        <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={l?.enabled ?? true} />{t("phoneSet.enabled")}</label>
                        <label className="flex items-center gap-2"><input type="checkbox" name="take_calls" defaultChecked={l?.take_calls ?? true} />{t("phoneSet.takeCalls")}</label>
                        <button className={btnSmall}>{t("phoneSet.save")}</button>
                        {l && !l.direct_e164 ? (
                          <Link href={`/dashboard/number?for=${m.userId}`} className={`text-sm ${link}`}>{t("phoneSet.getNumber")}</Link>
                        ) : null}
                      </div>
                    </form>
                    {l ? (
                      <form action={removeLine} className="mt-2">
                        <input type="hidden" name="line" value={l.id} />
                        <button className="text-xs text-danger-text underline underline-offset-2">{t("phoneSet.remove")}</button>
                      </form>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={`${panel} space-y-5 p-5`}>
            <div>
              <h2 className="font-semibold">{t("phoneSet.e911")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">{t("phoneSet.e911Intro")}</p>
            </div>
            {!e911ProvisioningOn() ? <Notice tone="warn">{t("phoneSet.provisioningOff")}</Notice> : null}
            <ul className="space-y-3">
              {nums.filter((n) => n.e164 === company || usedDirect.has(n.e164)).map((n) => (
                <li key={n.e164} className="rounded-xl border border-neutral-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">{t("phoneSet.numberLocation", { number: ltr(formatPhone(n.e164)) })}</span>
                    <span className={CARRIER_TONE[n.e911_status] ?? pill.idle}>{t.maybe(`phoneSet.carrier.${n.e911_status}`) ?? n.e911_status}</span>
                  </div>
                  {n.e911_detail ? <p className="mt-1 text-xs text-danger-text">{n.e911_detail}</p> : null}
                  {n.e164 === company ? (
                    <form action={setNumberLocation} className="mt-3 flex flex-wrap gap-2">
                      <input type="hidden" name="number" value={n.e164} />
                      <select name="location" defaultValue={n.e911_location_id ?? ""} required className={`${input} max-w-md`} aria-label={t("phoneSet.numberLocation", { number: formatPhone(n.e164) })}>
                        <option value="" disabled>{t("phone.whereTitle")}</option>
                        {business.map((l) => <option key={l.id} value={l.id}>{l.label}: {locationText(l)}</option>)}
                      </select>
                      <button className={btnSmall}>{t("phoneSet.setLocation")}</button>
                    </form>
                  ) : (
                    <p className="mt-1 text-sm text-slate">
                      {(() => {
                        const loc = ((locations ?? []) as Location[]).find((x) => x.id === n.e911_location_id);
                        return loc ? `${loc.label}: ${locationText(loc)}` : t("phone.notReady.no_location");
                      })()}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <details className="rounded-xl border border-neutral-200 p-4">
              <summary className="cursor-pointer font-medium">{t("phone.addPlace")}</summary>
              <form action={addBusinessLocation} className="mt-3 grid gap-3 sm:grid-cols-2">
                {field("label", t("phone.placeLabel"), { required: true, maxLength: 60 })}
                {field("street", t("phone.street"), { required: true, maxLength: 120 })}
                {field("detail", t("phone.detail"), { maxLength: 60 })}
                {field("city", t("phone.city"), { required: true, maxLength: 60 })}
                {field("state", t("phone.state"), { required: true, maxLength: 2, pattern: "[A-Za-z]{2}", placeholder: "IN" })}
                {field("postal", t("phone.postal"), { required: true, inputMode: "numeric", pattern: "[0-9]{5}(-[0-9]{4})?" })}
                <div className="sm:col-span-2"><button className={btnQuiet}>{t("phone.savePlace")}</button></div>
              </form>
            </details>
          </div>

          <form action={savePhoneSettings} className={`${panel} space-y-4 p-5`}>
            <div>
              <h2 className="font-semibold">{t("phoneSet.notify")}</h2>
              <p className="mt-1 text-sm text-neutral-600">{t("phoneSet.notifyIntro")}</p>
            </div>
            <label className="block">
              <span className={label}>{t("phoneSet.emails")}</span>
              <textarea name="emails" rows={3} dir="ltr" className={`${input} mt-1 h-auto py-2`} defaultValue={((settings?.e911_notify_emails as string[]) ?? []).join("\n")} />
            </label>
            <div className="max-w-[10rem]">{field("ring", t("phoneSet.ring"), { type: "number", min: 10, max: 60, defaultValue: (settings?.ring_seconds as number) ?? 25 })}</div>
            <button className={btn}>{t("phoneSet.saveSettings")}</button>
          </form>
        </>
      ) : null}
    </section>
  );
}
