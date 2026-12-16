"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Dialer } from "@/components/dialer";
import { btn, btnQuiet, btnSmall, input, label, panel } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { E911_NOTICE, E911_NOTICE_VERSION, locationText } from "@/lib/core/phone-system";
import { translator, type Locale } from "@/lib/i18n/messages";
import { createClient } from "@/lib/supabase/client";

type Place = { id: string; label: string; street: string; detail: string; city: string; state: string; postal: string; personal: boolean };
type State = {
  line: { id: string; extension: string; name: string; direct: string | null; callerId: "company" | "direct"; locationId: string | null } | null;
  company: string | null;
  ready: { ready: true; emergencyFrom: string } | { ready: false; reason: string };
  noticeAccepted: boolean;
  calling: boolean;
  locations: Place[];
  team: Array<{ extension: string; name: string }>;
};

// The team phone page: the 911 notice and "where are you" first, then the dialer and the team.
export function TeamPhone({ locale, orgId, contacts, initialTo, canSetUp = false }: { locale: Locale; orgId: string; contacts: Array<{ e164: string; name: string }>; initialTo: string; canSetUp?: boolean }) {
  const t = translator(locale);
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");
  const dial = useRef<((to: string) => void) | null>(null);
  const [alerts, setAlerts] = useState<string>("granted");
  useEffect(() => {
    if (typeof Notification !== "undefined") setAlerts(Notification.permission);
  }, []);

  const load = useCallback(async () => {
    const res = await fetch("/api/phone/state", { cache: "no-store" }).catch(() => null);
    if (res?.ok) {
      const s = (await res.json()) as State;
      setState(s);
      setPick((p) => p || s.line?.locationId || s.locations[0]?.id || "");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function accept() {
    setBusy(true);
    await createClient().rpc("accept_e911_notice", { p_org: orgId, p_version: E911_NOTICE_VERSION });
    setBusy(false);
    void load();
  }

  async function confirmPlace(id = pick) {
    if (!id) return;
    setBusy(true);
    setErr("");
    const res = await fetch("/api/phone/location", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: id }) });
    if (!res.ok) setErr(t("phoneSet.error"));
    setBusy(false);
    void load();
  }

  async function addPlace(form: FormData) {
    setBusy(true);
    setErr("");
    const v = (k: string) => String(form.get(k) ?? "").trim();
    const { data, error } = await createClient().rpc("add_emergency_location", {
      p_org: orgId, p_label: v("label"), p_street: v("street"), p_detail: v("detail"), p_city: v("city"),
      p_state: v("state").toUpperCase(), p_postal: v("postal"), p_personal: true,
    });
    setBusy(false);
    if (error || !data) {
      setErr(t("phoneSet.error"));
      return;
    }
    setAdding(false);
    setPick(data as string);
    await confirmPlace(data as string);
  }

  const reason = state && !state.ready.ready ? state.ready.reason : null;
  const here = state?.locations.find((l) => l.id === state.line?.locationId);
  const needsPlace = reason === "no_location" || reason === "confirm_location";

  return (
    <div className="space-y-6">
      {state && !state.calling ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{t("phone.callingOff")}</p>
      ) : (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{t("phone.e911Always")}</p>
      )}

      {state ? (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${state.ready.ready ? "bg-teal-50 text-teal-900" : "bg-amber-50 text-amber-900"}`}>
          {state.ready.ready
            ? t("phone.ready", { location: here ? locationText(here) : "" })
            : t.maybe(`phone.notReady.${reason}`) ?? t("phone.notReady.no_line")}
          {reason === "no_line" && canSetUp ? (
            <>
              {" "}
              <a href="/dashboard/settings/phone#lines" className="font-medium underline">{t("phone.setUpLines")}</a>
            </>
          ) : null}
        </p>
      ) : null}

      {alerts === "default" && state?.line ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-700">
          <button type="button" className={btnSmall} onClick={async () => setAlerts(await Notification.requestPermission())}>
            {t("phone.alertsOn")}
          </button>
          <span>{t("phone.install")}</span>
        </div>
      ) : null}

      {state && !state.noticeAccepted ? (
        <section className={`${panel} border-amber-300 p-5`} aria-labelledby="e911-notice">
          <h2 id="e911-notice" className="font-semibold">{t("phone.noticeTitle")}</h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-sm leading-relaxed text-neutral-700">
            {E911_NOTICE[locale].map((line) => <li key={line}>{line}</li>)}
          </ul>
          <button type="button" className={`${btn} mt-4`} disabled={busy} onClick={accept}>{t("phone.accept")}</button>
        </section>
      ) : null}

      {state?.line && state.noticeAccepted ? (
        <section className={`${panel} p-5`} aria-labelledby="where">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="where" className="font-semibold">{t("phone.whereTitle")}</h2>
            <span className="text-sm text-slate">{t("phone.yourLine", { ext: state.line.extension })}</span>
          </div>
          <p className="mt-1 text-sm text-neutral-600">{t("phone.whereHint")}</p>
          {here && !needsPlace ? <p className="mt-2 text-sm"><span className="font-medium">{t("phone.here")}:</span> <bdi dir="auto">{here.label}, {locationText(here)}</bdi></p> : null}
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <select aria-label={t("phone.whereTitle")} value={pick} onChange={(e) => setPick(e.target.value)} dir="auto" className={`${input} max-w-md`}>
              {state.locations.map((l) => (
                <option key={l.id} value={l.id}>{l.label}{l.personal ? ` (${t("phone.personal")})` : ""}: {locationText(l)}</option>
              ))}
            </select>
            <button type="button" className={needsPlace ? btn : btnSmall} disabled={busy || !pick} onClick={() => void confirmPlace()}>{t("phone.confirm")}</button>
            <button type="button" className={btnQuiet} onClick={() => setAdding(!adding)} aria-expanded={adding}>{t("phone.addPlace")}</button>
          </div>
          {adding ? (
            <form action={addPlace} className="mt-4 grid gap-3 sm:grid-cols-2">
              {(["label", "street", "detail", "city", "state", "postal"] as const).map((k) => (
                <label key={k} className="block">
                  <span className={label}>{t(k === "label" ? "phone.placeLabel" : `phone.${k}`)}</span>
                  <input name={k} required={k !== "detail"} maxLength={k === "state" ? 2 : 120} className={`${input} mt-1`}
                    {...(k === "postal" ? { inputMode: "numeric" as const, pattern: "[0-9]{5}(-[0-9]{4})?" } : {})}
                    {...(k === "state" ? { pattern: "[A-Za-z]{2}", placeholder: "IN" } : {})} />
                </label>
              ))}
              <div className="sm:col-span-2"><button className={btn} disabled={busy}>{t("phone.savePlace")}</button></div>
            </form>
          ) : null}
          {err ? <p role="alert" className="mt-2 text-sm text-danger-text">{err}</p> : null}
        </section>
      ) : null}


      <div className="grid items-start gap-6">
        <div className={`${panel} p-5`}>
          <Dialer
            locale={locale}
            initialTo={initialTo}
            contacts={contacts}
            dialRef={dial}
            callerIds={state ? { company: state.company, direct: state.line?.direct ?? null, preferred: state.line?.callerId ?? "company" } : undefined}
          />
        </div>
        {state?.team.length ? (
          <div className={`${panel} p-5`}>
            <h2 className="font-semibold">{t("phone.team")}</h2>
            <ul className="mt-3 divide-y divide-neutral-100">
              {state.team.filter((m) => m.extension !== state.line?.extension).map((m) => (
                <li key={m.extension} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate font-medium" dir="auto">{m.name}</span>
                    <span className="text-xs text-slate">{t("phone.ext", { ext: m.extension })}</span>
                  </span>
                  <button type="button" className={btnSmall} onClick={() => dial.current?.(m.extension)} aria-label={t("phone.callExt", { name: m.name })}>
                    {t("dialer.call")}
                  </button>
                </li>
              ))}
            </ul>
            {state.company ? <p className="mt-3 text-xs text-slate" dir="ltr">{formatPhone(state.company)}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
