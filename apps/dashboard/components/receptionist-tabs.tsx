import { TabNav } from "@/components/tabs";

// The receptionist's pages. The sidebar lists them on wide screens; phones get this row instead.
export const RECEPTIONIST_TABS = [
  { href: "/dashboard/settings", label: "Greeting and voice" },
  { href: "/dashboard/knowledge", label: "Knowledge" },
  { href: "/dashboard/settings/hours", label: "Hours" },
  { href: "/dashboard/settings/calls", label: "Call handling" },
  { href: "/dashboard/settings/staff", label: "Staff" },
  { href: "/dashboard/settings/notifications", label: "Notifications" },
  { href: "/dashboard/settings/team", label: "Team" },
];

export function ReceptionistTabs() {
  return <TabNav label="Receptionist pages" tabs={RECEPTIONIST_TABS} className="mb-6 lg:hidden" />;
}
