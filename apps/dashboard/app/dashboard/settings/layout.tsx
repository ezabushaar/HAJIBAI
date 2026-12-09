import { PageHeader } from "@/components/page";
import { TabNav } from "@/components/tabs";
import { pill } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { integrationStatus } from "@/lib/server/env";
import { requireOrg } from "@/lib/supabase/server";

const TABS = [
  { href: "/dashboard/settings", label: "General" },
  { href: "/dashboard/settings/hours", label: "Hours" },
  { href: "/dashboard/settings/calls", label: "Calls" },
  { href: "/dashboard/settings/staff", label: "Staff and knowledge" },
];

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireOrg();
  const { t } = await getT();
  // Tabs are translated by link; a tab with no dictionary entry keeps its English label.
  const tabKey: Record<string, string> = {
    "/dashboard/settings": "settings.tab.general",
    "/dashboard/settings/hours": "settings.tab.hours",
    "/dashboard/settings/calls": "settings.tab.calls",
    "/dashboard/settings/staff": "settings.tab.staff",
  };
  const tabs = TABS.map((tab) => ({ ...tab, label: t.maybe(tabKey[tab.href] ?? "") ?? tab.label }));
  const { data: cfg } = await supabase.from("receptionist_configs").select("published").maybeSingle();
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const answering = integrationStatus().voiceServiceLive;
  const published = !!cfg?.published;
  return (
    <div>
      <PageHeader
        title={
          <>
            {t("settings.title")}
            {!published ? (
              <span className={pill.idle}>{t("common.draft")}</span>
            ) : answering ? (
              <span className={pill.live}>
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                {t("common.live")}
              </span>
            ) : (
              <span className={pill.warning}>{t("common.approvedNotAnswering")}</span>
            )}
          </>
        }
      >
        {t("settings.onlyApproved")}{" "}
        {!published ? t("settings.notLive") : answering ? t("settings.answering") : t("settings.serviceOff")}
      </PageHeader>
      <TabNav label={t("settings.tabsLabel")} tabs={tabs} />
      <div className="pt-6">{children}</div>
    </div>
  );
}
