import { AiCallButton } from "@/components/ai-call";
import { Dialer } from "@/components/dialer";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page";
import { panel, pill } from "@/components/ui";
import { normalizeNumber, outboundSwitch } from "@/lib/core/outbound";
import { formatPhone } from "@/lib/core/phone";
import { dateLocale, ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { config } from "@/lib/server/env";
import { requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("dialer.title") };
}

const TONE: Record<string, string> = {
  connected: pill.success,
  voicemail: pill.idle,
  opted_out: pill.warning,
  busy: pill.warning,
  no_answer: pill.idle,
  rejected: pill.warning,
  failed: pill.danger,
  not_attempted: pill.idle,
  queued: pill.live,
  dialing: pill.live,
};

// Outbound calls: the team dials from the business number, or asks Hajib to call someone back.
export default async function DialerPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const to = normalizeNumber((await searchParams).to ?? "") ?? "";
  const { supabase } = await requireOrg();
  const { t, locale } = await getT();
  const c = config();
  const on = !!c.livekitWeb && outboundSwitch({ allowRealOutbound: c.allowRealOutbound, outboundTrunkId: c.outboundTrunkId }).on;
  const [{ data: numbers }, { data: people }, { data: recent }] = await Promise.all([
    supabase.from("phone_numbers").select("e164").order("created_at").limit(1),
    supabase.from("callers").select("e164, name").order("last_call_at", { ascending: false, nullsFirst: false }).limit(200),
    supabase
      .from("outbound_calls")
      .select("id, kind, to_e164, status, created_at, duration_seconds, purpose")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const business = numbers?.[0]?.e164 as string | undefined;
  const names = new Map((people ?? []).filter((p) => p.name).map((p) => [p.e164 as string, p.name as string]));

  return (
    <section className="space-y-6">
      <PageHeader title={t("dialer.title")}>
        {business ? t("dialer.intro", { number: ltr(formatPhone(business)) }) : t("dialer.noNumber")}
      </PageHeader>
      {!on ? <Notice tone="info">{t("dialer.off")}</Notice> : null}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className={`${panel} p-5`}>
          <Dialer locale={locale} initialTo={to} contacts={(people ?? []).map((p) => ({ e164: p.e164 as string, name: (p.name as string) ?? "" }))} />
          <p className="mt-4 text-xs leading-relaxed text-neutral-600">{t("dialer.rules")}</p>
        </div>
        <div className={`${panel} p-5`}>
          <h2 className="font-semibold">{t("dialer.aiTitle")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-neutral-600">{t("dialer.aiIntro")}</p>
          {to ? (
            <div className="mt-3">
              <div className="font-mono text-sm tabular-nums">{ltr(formatPhone(to))}</div>
              <AiCallButton to={to} locale={locale} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-neutral-600">{t("dialer.aiHow")}</p>
          )}
        </div>
      </div>
      <div>
        <h2 className="mb-3 font-semibold">{t("dialer.recent")}</h2>
        {!recent?.length ? (
          <p className="text-sm text-neutral-600">{t("dialer.recentEmpty")}</p>
        ) : (
          <ul className={`${panel} divide-y divide-neutral-100`}>
            {recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium" dir="auto">{names.get(r.to_e164 as string) ?? ltr(formatPhone(r.to_e164 as string))}</span>
                  <span className="text-xs text-slate">
                    {t(r.kind === "ai" ? "dialer.byAi" : "dialer.byTeam")}
                    {" · "}
                    {new Date(r.created_at as string).toLocaleString(dateLocale(locale), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </span>
                </span>
                <span className={TONE[r.status as string] ?? pill.idle}>
                  {t.maybe(`outbound.status.${r.status}`) ?? (r.status as string)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
