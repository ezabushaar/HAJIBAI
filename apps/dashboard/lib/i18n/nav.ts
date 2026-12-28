import type { Translate } from "./messages";

// Sidebar and tab labels are looked up by link, so a page added to the menu without a dictionary
// entry still shows, in English.
const NAV_KEYS: Record<string, string> = {
  "/dashboard": "nav.homePage",
  "/dashboard/calls": "nav.calls",
  "/dashboard/messages": "nav.messages",
  "/dashboard/contacts": "nav.contacts",
  "/dashboard/dialer": "nav.phone",
  "/dashboard/settings": "nav.greeting",
  "/dashboard/knowledge": "nav.knowledge",
  "/dashboard/settings/hours": "nav.hours",
  "/dashboard/settings/calls": "nav.callHandling",
  "/dashboard/settings/staff": "nav.staff",
  "/dashboard/settings/smart": "nav.smart",
  "/dashboard/settings/notifications": "nav.notifications",
  "/dashboard/org": "org.overview",
  "/dashboard/settings/booking": "booking.title",
  "/dashboard/settings/capabilities": "caps.title",
  "/dashboard/number": "nav.number",
  "/dashboard/billing": "nav.planBilling",
  "/dashboard/settings/team": "nav.team",
  "/dashboard/account": "nav.account",
  "/dashboard/settings/phone": "phoneSet.title",
  "/dashboard/integrations": "nav.integrations",
};

const GROUP_KEYS: Record<string, string> = {
  Inbox: "nav.group.inbox",
  Receptionist: "nav.receptionist",
  Account: "nav.group.account",
  Setup: "nav.group.setup",
};

export const navLabel = (t: Translate, href: string, fallback: string) => t.maybe(NAV_KEYS[href] ?? "") ?? fallback;
export const groupLabel = (t: Translate, label: string) => t.maybe(GROUP_KEYS[label] ?? "") ?? label;
