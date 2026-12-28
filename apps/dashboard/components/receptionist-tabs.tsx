import { TabNav } from "@/components/tabs";
import { navLabel } from "@/lib/i18n/nav";
import { getT } from "@/lib/i18n/server";

// The receptionist's pages, as one row of tabs: the sidebar holds a single Receptionist link.
export const RECEPTIONIST_TABS = [
  { href: "/dashboard/settings", label: "What callers hear" },
  { href: "/dashboard/settings/capabilities", label: "What it can do" },
  { href: "/dashboard/knowledge", label: "Knowledge" },
  { href: "/dashboard/settings/hours", label: "Hours" },
  { href: "/dashboard/settings/staff", label: "Where calls go" },
  { href: "/dashboard/settings/booking", label: "Appointments" },
  { href: "/dashboard/settings/calls", label: "More options" },
];

export async function ReceptionistTabs() {
  const { t } = await getT();
  const tabs = RECEPTIONIST_TABS.map((tab) => ({ ...tab, label: navLabel(t, tab.href, tab.label) }));
  return <TabNav label={t("nav.receptionistPages")} tabs={tabs} className="mb-6" />;
}
