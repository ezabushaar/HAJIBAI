import { OpenFromHash } from "@/components/open-from-hash";
import Link from "next/link";
import { connectCrm, disconnectCrm } from "@/app/actions/crm";
import { revokeKey } from "@/app/actions/integrations";
import { adminDb } from "@/lib/server/admin-db";
import { input, label } from "@/components/ui";
import { ApiKeyForm } from "@/components/api-key-form";
import { Notice } from "@/components/notice";
import { PageHeader, SettingGroup, SettingRow, StateChip } from "@/components/page";
import { BrandLogo } from "@/components/brand-logo";
import { NoAccess } from "@/components/no-access";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall, link, panel, pill } from "@/components/ui";
import { dateLocale, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { requestOrigin } from "@/lib/server/origin";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("nav.integrations") };
}

function Code({ children }: { children: string }) {
  return (
    <pre dir="ltr" className="overflow-x-auto rounded-xl bg-carbon p-4 text-[12.5px] leading-relaxed text-white/90">
      <code>{children}</code>
    </pre>
  );
}

type Links = { webhook: boolean; calendar: string | null; crm: Set<string>; keys: boolean };
const APPS: Array<{ key: string; name: string; href: string; status: (l: Links) => boolean }> = [
  { key: "google", name: "Google Calendar", href: "/dashboard/settings/booking#calendar", status: (l) => l.calendar === "google" },
  { key: "outlook", name: "Microsoft Outlook", href: "/dashboard/settings/booking#calendar", status: (l) => l.calendar === "microsoft" || l.calendar === "outlook" },
  { key: "hubspot", name: "HubSpot", href: "/dashboard/integrations#crm", status: (l) => l.crm.has("hubspot") },
  { key: "gohighlevel", name: "GoHighLevel", href: "/dashboard/integrations#crm", status: (l) => l.crm.has("gohighlevel") },
  { key: "zapier", name: "Zapier", href: "/dashboard/settings/calls#integrations", status: (l) => l.webhook },
  { key: "make", name: "Make", href: "/dashboard/settings/calls#integrations", status: (l) => l.webhook },
  { key: "mcp", name: "AI assistants (MCP)", href: "/dashboard/integrations#mcp", status: (l) => l.keys },
  { key: "rest", name: "REST API", href: "/dashboard/integrations#rest", status: (l) => l.keys },
];

// Connect HAJIB to other tools: API keys, the REST API, the MCP server for AI assistants, and the
// per-call webhook for Zapier and Make.
export default async function Integrations({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const admin = canManage(org.role);
  const site = await requestOrigin();
  const { data: keys, error } = admin
    ? await supabase.from("api_keys").select("id, name, prefix, can_write, created_at, last_used_at, revoked_at").order("created_at", { ascending: false }).limit(50)
    : { data: [], error: null };
  // CRM connections: tokens stay on the server; only status is shown.
  const { data: crmRows } = admin
    ? await adminDb().from("crm_connections").select("kind, account_ref, last_error, last_synced_at").eq("organization_id", org.id)
    : { data: [] };
  const crm = new Map((crmRows ?? []).map((r) => [String(r.kind), r]));
  // What is connected, for the app tiles. Each read is on its own so one missing table never hides the page.
  const [{ data: hook }, { data: cal }] = await Promise.all([
    supabase.from("receptionist_configs").select("webhook_url").maybeSingle(),
    admin ? adminDb().from("calendar_connections").select("provider").eq("organization_id", org.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const links: Links = {
    webhook: !!hook?.webhook_url,
    calendar: (cal?.provider as string | undefined) ?? null,
    crm: new Set(crm.keys()),
    keys: (keys ?? []).some((k) => !k.revoked_at),
  };
  const day = (iso: string) => new Date(iso).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric", year: "numeric" });

  return (
    <div className="space-y-10">
      <PageHeader title={t("nav.integrations")}>{t("api.intro")}</PageHeader>

      {/* Every app HAJIB connects to, one tile each, with where it stands and where to set it up. */}
      <section aria-labelledby="apps-title">
        <h2 id="apps-title" className="text-[15px] font-semibold text-ink">{t("api.appsTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">{t("api.appsIntro")}</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {APPS.map((a) => {
            const on = a.status(links);
            return (
              <li key={a.key}>
                <Link href={a.href} className="group flex h-full flex-col gap-3 rounded-2xl border border-line bg-white p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
                  <span className="flex items-center justify-between gap-2">
                    <BrandLogo brand={a.key} name={a.name} />
                    <StateChip tone={on ? "on" : "idle"}>{on ? t("more.s.connectedShort") : t("more.s.notConnected")}</StateChip>
                  </span>
                  <span className="text-[15px] font-semibold text-ink">{a.name}</span>
                  <span className="text-sm text-neutral-600">{t(`apps.${a.key}` as MessageKey)}</span>
                  <span className="mt-auto text-sm font-medium text-teal-700 group-hover:underline">{on ? t("apps.manage") : t("apps.setUp")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <OpenFromHash />
      <SettingGroup title={t("more.g.developers")}>
      {admin ? (
        <SettingRow id="crm" icon="crm" iconTone="blue" title={t("crmlink.title")} intro={t("crmlink.intro")} state={crm.size ? t("more.s.crmConnected", { n: crm.size }) : t("more.s.notConnected")} tone={crm.size ? "on" : "idle"}>
          {sp.error === "crm" || sp.error === "crm_location" ? <Notice tone="bad">{t(sp.error === "crm" ? "crmlink.errToken" : "crmlink.errLocation")}</Notice> : null}
          {sp.saved === "crm" ? <Notice tone="ok">{t("crmlink.saved")}</Notice> : null}
          <ul className="grid gap-3 lg:grid-cols-2">
            {(["hubspot", "gohighlevel"] as const).map((k) => {
              const row = crm.get(k);
              return (
                <li key={k} className={`${panel} space-y-3 p-4`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{k === "hubspot" ? "HubSpot" : "GoHighLevel"}</span>
                    {row ? <span className={row.last_error ? pill.warning : pill.success}>{row.last_error ? t("crmlink.problem") : t("crmlink.connected")}</span> : null}
                  </div>
                  <p className="text-sm text-neutral-600">{t(`crmlink.${k}.how`)}</p>
                  {row?.last_error ? <p className="text-sm text-red-700">{String(row.last_error)}</p> : null}
                  {row ? (
                    <form action={disconnectCrm}>
                      <input type="hidden" name="kind" value={k} />
                      <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("crmlink.disconnect")}</SubmitButton>
                    </form>
                  ) : (
                    <form action={connectCrm} className="space-y-3">
                      <input type="hidden" name="kind" value={k} />
                      <div>
                        <label htmlFor={`tok-${k}`} className={label}>{t("crmlink.token")}</label>
                        <input id={`tok-${k}`} name="token" type="password" autoComplete="off" required className={`${input} mt-1 w-full`} />
                      </div>
                      {k === "gohighlevel" ? (
                        <div>
                          <label htmlFor="ghl-loc" className={label}>{t("crmlink.location")}</label>
                          <input id="ghl-loc" name="account_ref" dir="ltr" required className={`${input} mt-1 w-full`} />
                        </div>
                      ) : null}
                      <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("crmlink.connect")}</SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </SettingRow>
      ) : null}

      {admin ? (
        <SettingRow id="keys" icon="key" iconTone="ink" title={t("api.keysTitle")} intro={t("api.keysIntro")} state={(keys ?? []).filter((k) => !k.revoked_at).length ? t("more.s.keys", { n: (keys ?? []).filter((k) => !k.revoked_at).length }) : t("more.s.noneYet")} tone={"idle"}>
          <div className={`${panel} max-w-3xl p-4 sm:p-5`}>
            <ApiKeyForm locale={locale} />
          </div>
          {error ? <div className="mt-3"><Notice>{t("api.notReady")}</Notice></div> : null}
          {keys?.length ? (
            <ul className={`${panel} mt-4 max-w-3xl divide-y divide-neutral-200 text-sm`}>
              {keys.map((k) => (
                <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="font-medium" dir="auto">{k.name}</span>{" "}
                    <code className="text-xs text-neutral-600" dir="ltr">{k.prefix}_…</code>{" "}
                    <span className={k.revoked_at ? pill.idle : k.can_write ? pill.warning : pill.success}>
                      {k.revoked_at ? t("api.revoked") : k.can_write ? t("api.readWrite") : t("api.readOnly")}
                    </span>
                    <span className="block text-xs text-neutral-500">
                      {t("api.createdOn", { date: day(k.created_at as string) })}
                      {k.last_used_at ? ` · ${t("api.lastUsed", { date: day(k.last_used_at as string) })}` : ` · ${t("api.neverUsed")}`}
                    </span>
                  </span>
                  {!k.revoked_at ? (
                    <form action={revokeKey}>
                      <input type="hidden" name="id" value={k.id} />
                      <SubmitButton className={btnSmall} pendingText={t("team.revoking")}>{t("api.revoke")}</SubmitButton>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </SettingRow>
      ) : (
        <div className="py-4"><NoAccess who="admin" /></div>
      )}

      <SettingRow id="mcp" icon="ai" iconTone="ink" title={t("api.mcpTitle")} intro={t("api.mcpIntro")} state={t("more.s.ready")} tone={"idle"}>
        <div className="max-w-3xl space-y-3">
          <Code>{`URL:     ${site}/api/mcp
Header:  Authorization: Bearer hjb_your_key

Tools: get_business, call_stats, list_calls, get_call,
       list_messages, set_message_status, list_contacts`}</Code>
          <p className="text-sm text-neutral-600">{t("api.mcpHow")}</p>
        </div>
      </SettingRow>

      <SettingRow id="rest" icon="code" iconTone="ink" title={t("api.restTitle")} intro={t("api.restIntro")} state={t("more.s.ready")} tone={"idle"}>
        <div className="max-w-3xl space-y-3">
          <Code>{`curl ${site}/api/v1/calls?limit=10 \\
  -H "Authorization: Bearer hjb_your_key"

GET   /api/v1/me                      your business
GET   /api/v1/stats?days=7            totals
GET   /api/v1/calls?to_check=true     calls to check
GET   /api/v1/calls/{id}              one call and transcript
GET   /api/v1/messages?status=open    messages and orders
GET   /api/v1/bookings                appointments the receptionist booked
PATCH /api/v1/messages/{id}           {"status":"done"}  (write keys)
GET   /api/v1/contacts?search=sara    callers`}</Code>
        </div>
      </SettingRow>
      </SettingGroup>
    </div>
  );
}
