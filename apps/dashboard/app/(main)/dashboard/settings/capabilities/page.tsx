import Link from "next/link";
import { RowIcon, type RowIconName, type RowTone } from "@/components/row-icon";
import { StateChip } from "@/components/page";
import { type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { adminDb } from "@/lib/server/admin-db";
import { config, integrationStatus } from "@/lib/server/env";
import { requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("caps.title") };
}

// What the receptionist can do, in three groups (design v6): working now, being set up, and
// available to add. Every state is read from the business's own settings and connections plus
// the platform switches, never assumed: "Being set up" means turned on here but not yet working.
type State = "on" | "setup" | "reconnect" | "approval" | "off";
type Cap = { key: string; icon: RowIconName; tone: RowTone; href: string; state: State };

export default async function Capabilities() {
  const { supabase, org } = await requireOrg();
  const { t } = await getT();
  const c = config();
  const s = integrationStatus();
  const one = async <T,>(q: PromiseLike<{ data: T | null }>) => {
    try {
      return (await q).data;
    } catch {
      return null;
    }
  };
  const [cfg, people, cal, crm] = await Promise.all([
    one(supabase.from("receptionist_configs").select("*").maybeSingle()),
    one(supabase.from("contacts").select("id, approved, active").eq("approved", true).eq("active", true)),
    one(adminDb().from("calendar_connections").select("last_error").eq("organization_id", org.id).maybeSingle()),
    one(adminDb().from("crm_connections").select("kind, last_error").eq("organization_id", org.id)),
  ]);
  const r = (cfg ?? {}) as Record<string, unknown>;
  const crmRows = (crm ?? []) as Array<{ last_error: string | null }>;

  const caps: Cap[] = [
    { key: "transfer", icon: "phone", tone: "teal", href: "/dashboard/settings/staff", state: !(people as unknown[] | null)?.length ? "off" : c.transferLive ? "on" : "setup" },
    { key: "booking", icon: "calendar", tone: "teal", href: "/dashboard/settings/booking", state: !r.booking_enabled ? "off" : !cal ? "setup" : (cal as { last_error: string | null }).last_error ? "reconnect" : "on" },
    ...(c.textingFeature ? [{ key: "texts", icon: "sms", tone: "teal", href: "/dashboard/settings/calls#texts", state: !r.caller_texts_enabled ? "off" : c.callerSms ? "on" : "approval" } as Cap] : []),
    { key: "emails", icon: "mail", tone: "blue", href: "/dashboard/settings/calls#emails", state: r.email_alerts === false ? "off" : s.callEmails ? "on" : "setup" },
    { key: "chat", icon: "chat", tone: "blue", href: "/dashboard/settings/calls#chat", state: r.chat_enabled ? "on" : "off" },
    { key: "crm", icon: "crm", tone: "blue", href: "/dashboard/integrations#crm", state: !crmRows.length ? "off" : crmRows.some((x) => x.last_error) ? "reconnect" : "on" },
    { key: "apps", icon: "plug", tone: "blue", href: "/dashboard/settings/calls#integrations", state: r.webhook_url ? "on" : "off" },
    { key: "recording", icon: "record", tone: "sand", href: "/dashboard/settings/calls#recording", state: !r.recording_enabled ? "off" : c.recordingReady ? "on" : "setup" },
    { key: "orders", icon: "bag", tone: "teal", href: "/dashboard/settings/smart#orders", state: r.orders_enabled ? "on" : "off" },
  ];
  const groups: Array<[string, Cap[]]> = [
    ["caps.g.on", caps.filter((x) => x.state === "on")],
    ["caps.g.setup", caps.filter((x) => x.state === "setup" || x.state === "approval" || x.state === "reconnect")],
    ["caps.g.off", caps.filter((x) => x.state === "off")],
  ];
  const chip = (st: State) =>
    st === "on" ? <StateChip tone="on">{t("caps.s.on")}</StateChip>
    : st === "off" ? <StateChip>{t("caps.s.off")}</StateChip>
    : <StateChip tone="wait">{t(`caps.s.${st}` as MessageKey)}</StateChip>;

  return (
    <div className="space-y-8">
      <p className="max-w-2xl text-[15px] text-neutral-600">{t("caps.intro")}</p>
      {groups.map(([title, list]) =>
        list.length ? (
          <section key={title} aria-label={t(title as MessageKey)}>
            <h2 className="mb-3 text-[15px] font-semibold text-ink">
              {t(title as MessageKey)} <span className="font-normal text-neutral-600">· {list.length}</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((x) => (
                <li key={x.key}>
                  <Link href={x.href} className="group flex h-full flex-col gap-3 rounded-2xl border border-line bg-white p-4 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
                    <span className="flex items-start justify-between gap-2">
                      <RowIcon name={x.icon} tone={x.tone} />
                      {chip(x.state)}
                    </span>
                    <span className="text-[15px] font-semibold text-ink">{t(`caps.${x.key}.t` as MessageKey)}</span>
                    <span className="text-sm text-neutral-600">
                      {t(`caps.${x.key}.${x.state === "on" ? "on" : x.state === "off" ? "off" : "wait"}` as MessageKey)}
                    </span>
                    <span className="mt-auto text-sm font-medium text-teal-700 group-hover:underline">
                      {x.state === "off" ? t("caps.add") : x.state === "reconnect" ? t("caps.reconnect") : t("caps.open")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}
