"use client";

import { usePathname } from "next/navigation";
import { TabNav } from "@/components/tabs";

export function SettingsTabs({ label, tabs }: { label: string; tabs: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  if (!tabs.some((t) => t.href === pathname)) return null;
  return <TabNav label={label} tabs={tabs} className="mb-6" />;
}

// Hides its children on the account pages that live under /dashboard/settings, so they do not
// carry the Receptionist header.
export function HideOnSettingsPages({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (["/dashboard/settings/team", "/dashboard/settings/phone", "/dashboard/settings/notifications"].includes(pathname)) return null;
  return <>{children}</>;
}
