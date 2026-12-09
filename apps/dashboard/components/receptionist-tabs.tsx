import { TabNav } from "@/components/tabs";
import { navLabel } from "@/lib/i18n/nav";
import { getT } from "@/lib/i18n/server";

// The receptionist's pages. The sidebar lists them on wide screens; phones get this row instead.
export const RECEPTIONIST_TABS = [
  { href: "/dashboard/settings", label: "Greeting and voice" },
  { href: "/dashboard/knowledge", label: "Knowledge" },
  { href: "/dashboard/settings/hours", label: "Hours" },
  { href: "/dashboard/settings/calls", label: "Call handling" },
  { href: "/dashboard/settings/menu", label: "Services and prices" },
  { href: "/dashboard/settings/staff", label: "Staff" },
  { href: "/dashboard/settings/smart", label: "Smart features" },
  { href: "/dashboard/settings/notifications", label: "Notifications" },
  { href: "/dashboard/settings/team", label: "Team" },
];

export async function ReceptionistTabs() {
  const { t } = await getT();
  const tabs = RECEPTIONIST_TABS.map((tab) => ({ ...tab, label: navLabel(t, tab.href, tab.label) }));
  return <TabNav label={t("nav.receptionistPages")} tabs={tabs} className="mb-6 lg:hidden" />;
}
