import Link from "next/link";
import { purchaseNumber } from "@/app/actions/number";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, input, label, link, panel } from "@/components/ui";
import { canBuyNumber } from "@/lib/core/billing";
import { formatPhone, isUsLocalE164, parseAreaCode, parseState, US_STATES } from "@/lib/core/phone";
import type { AvailableNumber } from "@/lib/core/twilio";
import { memorableTags, PATTERN_KINDS } from "@/lib/core/memorable";
import { parseCity, parseContains, parseDepth, parsePattern } from "@/lib/core/number-search";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { rich } from "@/lib/i18n/rich";
import { numberSearchReady, numberSetupReady, searchNumbers } from "@/lib/server/provisioning";
import { loadSetup } from "@/lib/setup";
import { OpenFromHash } from "@/components/open-from-hash";
import { LinkRow, SettingGroup, SettingRow } from "@/components/page";
import { loadReceptionistStatus } from "@/lib/server/receptionist-status";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("number.title") };
}

type Params = {
  area?: string; state?: string; city?: string; pattern?: string; contains?: string; more?: string;
  confirm?: string; via?: string; error?: string; done?: string; for?: string;
};

export default async function NumberPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const setup = await loadSetup(supabase);
  const rs = await loadReceptionistStatus(supabase, setup);
  const manager = canManage(org.role);
  // ?for=<member> picks a direct number for one team member instead of the main number.
  const forUser = sp.for && /^[0-9a-f-]{36}$/i.test(sp.for) ? sp.for : null;
  const forName = forUser
    ? ((await supabase.from("team_lines").select("display_name").eq("user_id", forUser).maybeSingle()).data?.display_name as string | undefined) ?? null
    : null;
  const keep = forUser ? `&for=${forUser}` : "";

  if (setup.number && !forUser) {
    const { data: num } = await supabase.from("phone_numbers").select("e911_status").eq("e164", setup.number).maybeSingle();
    const e911 = (num?.e911_status as string | undefined) ?? null;
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t("number.title")}</h1>
        {sp.done ? <Notice tone="ok">{t("number.connected")}</Notice> : null}
        <div className={`${panel} p-5`}>
          <div className="text-xs text-slate">{t("number.line")}</div>
          <div className="mt-1 font-mono text-3xl font-medium tabular-nums tracking-[-0.02em]">{ltr(formatPhone(setup.number))}</div>
          {e911 ? (
            <Link href="/dashboard/settings/phone" className={`mt-2 inline-block text-sm ${link}`}>
              {t("number.e911", { status: t.maybe(`phoneSet.carrier.${e911}`) ?? e911 })}
            </Link>
          ) : null}
        </div>
        <OpenFromHash />
        <SettingGroup title={t("num.g.title")}>
          <LinkRow
            href="/dashboard?status=1"
            icon="voice"
            iconTone="teal"
            title={t("num.r.answering")}
            state={rs.state === "live" ? t("number.liveNote") : rs.state === "draft" ? t("status.v.draft") : t(`home.state.${rs.state === "unknown" ? "unknownSub" : rs.state === "setup" ? "setupSub" : "activatingSub"}`)}
            tone={rs.state === "live" ? "on" : "wait"}
          />
          <LinkRow href="/dashboard/settings/phone" icon="shield" iconTone="sand" title={t("num.r.e911")} state={e911 ? (t.maybe(`phoneSet.carrier.${e911}`) ?? e911) : t("more.s.notSet")} tone={e911 === "registered" ? "on" : "wait"} />
          <SettingRow id="forward" icon="callme" iconTone="teal" title={t("fwd.title")} intro={t("number.forwardNote")} state={t("fwd.sub")}>
            <ol className="space-y-3 text-[15px] text-ink">
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-semibold">1</span><span>{t("fwd.s1")} <bdi dir="ltr" className="rounded-md bg-canvas px-2 py-0.5 font-mono font-semibold">*72 {formatPhone(setup.number)}</bdi></span></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-semibold">2</span><span>{t("fwd.s2")}</span></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-canvas text-xs font-semibold">3</span><span>{t("fwd.s3")}</span></li>
            </ol>
            <p className="mt-4 text-sm text-neutral-600">{t("fwd.undo")} <bdi dir="ltr" className="font-mono font-semibold">*73</bdi>. {t("fwd.carrier")}</p>
          </SettingRow>
          <LinkRow href="/dashboard/number/port" icon="plug" iconTone="blue" title={t("port.link")} state={t("num.r.portState")} />
        </SettingGroup>
        {!setup.steps.live ? (
          <p className="text-sm text-neutral-600">{rich(t("number.approveRest"), { link: <Link href="/dashboard/settings" className={link}>{t("number.approveLink")}</Link> })}</p>
        ) : null}
      </section>
    );
  }

  const heading = (
    <h1 className="text-2xl font-semibold tracking-[-0.02em]">{forUser ? t("number.chooseDirect", { name: forName ?? "" }) : t("number.choose")}</h1>
  );

  if (setup.openOrder) {
    return (
      <section className="space-y-4">
        {heading}
        <FormError code={sp.error} locale={locale} />
        <Notice tone="warn">{t("number.reserved", { number: ltr(formatPhone(setup.openOrder.e164)) })}</Notice>
        {manager ? (
          <form action={purchaseNumber}>
            <input type="hidden" name="e164" value={setup.openOrder.e164} />
            <SubmitButton className={btn} pendingText={t("number.connecting")}>{t("number.finish")}</SubmitButton>
          </form>
        ) : null}
      </section>
    );
  }

  if (!canBuyNumber(setup.billingState)) {
    return (
      <section className="space-y-4">
        {heading}
        {setup.billing?.plan === "pilot" ? (
          <Notice>{t("number.pilot")}</Notice>
        ) : (
          <>
            <Notice>{t("number.needsSubscription")}</Notice>
            <Link href="/dashboard/billing" className={btn}>{t("number.toBilling")}</Link>
          </>
        )}
      </section>
    );
  }

  if (!numberSetupReady() || !numberSearchReady()) {
    return (
      <section className="space-y-4">
        {heading}
        <Notice>{t("number.notOpen")}</Notice>
      </section>
    );
  }

  if (!manager) {
    return (
      <section className="space-y-4">
        {heading}
        <Notice>{t("number.onlyManager")}</Notice>
      </section>
    );
  }

  const confirm = sp.confirm && isUsLocalE164(sp.confirm) ? sp.confirm : null;
  if (confirm) {
    const { count: places } = await supabase
      .from("emergency_locations").select("id", { count: "exact", head: true }).eq("organization_id", org.id).is("owned_by", null);
    const hasAddress = Boolean(places);
    return (
      <section className="space-y-4">
        {heading}
        <div className={`${panel} max-w-xl p-5`}>
          <div className="text-sm text-neutral-600">{t("number.picked")}</div>
          <div className="mt-1 font-mono text-3xl font-medium tabular-nums tracking-[-0.02em]">{ltr(formatPhone(confirm))}</div>
          <p className="mt-3 text-sm text-neutral-600">{t("number.confirmNote")}</p>
          <FormError code={sp.error} locale={locale} />
          <div className="mt-5 flex flex-wrap gap-3">
            <form action={purchaseNumber} className="w-full space-y-4">
              <input type="hidden" name="e164" value={confirm} />
              {sp.via === "telnyx" ? <input type="hidden" name="via" value="telnyx" /> : null}
              {forUser ? <input type="hidden" name="for" value={forUser} /> : null}
              {!hasAddress ? (
                <fieldset className="space-y-3 rounded-xl border border-neutral-200 p-4">
                  <legend className="px-1 text-sm font-semibold">{t("number.addressTitle")}</legend>
                  <p className="text-sm text-neutral-600">{t("number.addressNote")}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {([
                      ["street", "phone.street", { required: true, maxLength: 120, autoComplete: "address-line1" }],
                      ["detail", "phone.detail", { maxLength: 60, autoComplete: "address-line2" }],
                      ["city", "phone.city", { required: true, maxLength: 60, autoComplete: "address-level2" }],
                      ["state", "phone.state", { required: true, maxLength: 2, pattern: "[A-Za-z]{2}", placeholder: "IN", autoComplete: "address-level1" }],
                      ["postal", "phone.postal", { required: true, inputMode: "numeric" as const, pattern: "[0-9]{5}(-[0-9]{4})?", autoComplete: "postal-code" }],
                    ] as const).map(([name, key, extra]) => (
                      <label key={name} className="block">
                        <span className="block text-sm font-medium">{t(key)}</span>
                        <input name={name} className={`${input} mt-1`} {...extra} />
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              <SubmitButton className={btn} pendingText={t("number.settingUp")}>{t("number.confirm")}</SubmitButton>
            </form>
            <Link href={`/dashboard/number${forUser ? `?for=${forUser}` : ""}`} className={btnQuiet}>{t("number.pickDifferent")}</Link>
          </div>
        </div>
      </section>
    );
  }

  const areaCode = sp.area ? parseAreaCode(sp.area) : null;
  const state = sp.state ? parseState(sp.state) : null;
  const city = parseCity(sp.city);
  const pattern = parsePattern(sp.pattern);
  const contains = parseContains(sp.contains);
  const depth = parseDepth(sp.more);
  // The business address (if added) suggests numbers near it before anyone types an area code.
  const { data: place } = await supabase
    .from("emergency_locations").select("city, state, postal").eq("organization_id", org.id).is("owned_by", null)
    .order("created_at").limit(1).maybeSingle();
  const home = place as { city: string; state: string; postal: string } | null;
  const nearHome = !!home && sp.area === undefined && sp.state === undefined && sp.city === undefined;
  const searched = sp.area !== undefined || sp.state !== undefined || sp.city !== undefined || nearHome;
  let results: AvailableNumber[] = [];
  let canLoadMore = false;
  let searchError: string | null = null;
  if (searched) {
    if (sp.area && !areaCode) {
      searchError = t("number.areaInvalid");
    } else if (sp.contains && !contains) {
      searchError = t("number.containsInvalid");
    } else {
      const { data: allowed } = await supabase.rpc("rate_limit_hit", { p_action: "number_search" });
      if (!allowed) {
        searchError = t("number.tooMany");
      } else {
        try {
          const found = await searchNumbers(
            nearHome && home
              ? { areaCode: null, state: home.state, postalCode: home.postal.slice(0, 5) }
              : { areaCode, state, city, pattern, contains, depth },
          );
          results = found.numbers;
          canLoadMore = found.more;
        } catch {
          searchError = t("number.searchDown");
        }
      }
    }
  }

  return (
    <section className="space-y-5">
      {heading}
      <p className="max-w-2xl text-sm text-neutral-600">{t("number.searchIntro")}</p>
      <FormError code={sp.error} locale={locale} />
      <form method="get" className="flex flex-wrap items-end gap-3">
        {forUser ? <input type="hidden" name="for" value={forUser} /> : null}
        <div>
          <label htmlFor="area" className={label}>{t("number.areaCode")}</label>
          <input id="area" name="area" inputMode="numeric" maxLength={5} placeholder="317" defaultValue={sp.area ?? ""} className={`${input} mt-1 w-28`} />
        </div>
        <div>
          <label htmlFor="state" className={label}>{t("number.state")}</label>
          <select id="state" name="state" defaultValue={state ?? ""} className={`${input} mt-1 w-28`}>
            <option value="">{t("number.any")}</option>
            {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="city" className={label}>{t("number.city")}</label>
          <input id="city" name="city" maxLength={40} placeholder="Indianapolis" defaultValue={city ?? ""} className={`${input} mt-1 w-40`} />
        </div>
        <div>
          <label htmlFor="pattern" className={label}>{t("number.pattern")}</label>
          <select id="pattern" name="pattern" defaultValue={pattern ?? ""} className={`${input} mt-1 w-52`}>
            <option value="">{t("number.patternAny")}</option>
            {PATTERN_KINDS.map((k) => <option key={k} value={k}>{t(`number.pattern.${k}`)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="contains" className={label}>{t("number.contains")}</label>
          <input id="contains" name="contains" inputMode="numeric" maxLength={7} placeholder="7000" defaultValue={contains ?? sp.contains ?? ""} className={`${input} mt-1 w-28`} />
        </div>
        <button className={btnQuiet}>{t("number.search")}</button>
      </form>
      {searchError ? <Notice tone="bad">{searchError}</Notice> : null}
      {searched && !searchError && !results.length ? (
        <Notice>{t("number.noResults")}</Notice>
      ) : null}
      {nearHome && home && results.length ? (
        <div className="space-y-2">
          <p className="text-sm text-neutral-700">{t("number.nearHome", { place: `${home.city}, ${home.state} ${home.postal.slice(0, 5)}` })}</p>
          <div className="flex flex-wrap gap-2">
            {[...new Set(results.map((n) => n.e164.slice(2, 5)))].map((code) => (
              <Link key={code} href={`/dashboard/number?area=${code}${keep}`} className={btnQuiet} dir="ltr">{code}</Link>
            ))}
          </div>
        </div>
      ) : null}
      {areaCode && results.length && !results.some((n) => n.e164.startsWith(`+1${areaCode}`)) ? (
        <Notice>{t("number.nearby", { area: areaCode })}</Notice>
      ) : null}
      {results.length ? <p className="text-sm text-neutral-600">{t("number.found", { count: String(results.length) })}</p> : null}
      {results.length ? (
        <ul className={`${panel} divide-y divide-neutral-200`}>
          {results.map((n) => (
            <li key={n.e164} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <span>
                <span className="font-mono font-medium tabular-nums">{ltr(n.display)}</span>
                <span className="ms-3 text-sm text-neutral-600">{[n.locality, n.region].filter(Boolean).join(", ")}</span>
                {memorableTags(n.e164).length ? (
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {memorableTags(n.e164).slice(0, 3).map((tag) => (
                      <span key={`${tag.tag}${tag.digits}`} className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800">
                        {t(`number.tag.${tag.tag}`, { digits: tag.digits })}
                      </span>
                    ))}
                  </span>
                ) : null}
              </span>
              <Link href={`/dashboard/number?confirm=${encodeURIComponent(n.e164)}${n.carrier === "telnyx" ? "&via=telnyx" : ""}${keep}`} className={btnQuiet}>{t("number.chooseOne")}</Link>
            </li>
          ))}
        </ul>
      ) : null}
      {results.length && canLoadMore ? (
        <Link
          className={btnQuiet}
          href={`/dashboard/number?${new URLSearchParams({
            ...(areaCode ? { area: areaCode } : {}),
            ...(state ? { state } : {}),
            ...(city ? { city } : {}),
            ...(pattern ? { pattern } : {}),
            ...(contains ? { contains } : {}),
            ...(forUser ? { for: forUser } : {}),
            more: String(Math.min(depth + 1, 2)),
          }).toString()}`}
        >
          {t("number.showMore")}
        </Link>
      ) : null}
    </section>
  );
}
