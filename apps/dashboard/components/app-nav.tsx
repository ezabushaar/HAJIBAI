"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CompactMark } from "@/components/brand-mark";

export type NavItem = { href: string; label: string; icon: IconName; badge?: number; badgeLabel?: string; badgeTone?: "warning"; also?: string[]; exclude?: string[] };
export type NavGroup = { label?: string; items: NavItem[] };
export type LineStatus = "live" | "draft" | "pending";
export type IconName = keyof typeof ICONS;

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";

const STATUS: Record<LineStatus, { text: string; dot: string }> = {
  live: { text: "Answering calls", dot: "bg-teal-500" },
  draft: { text: "Draft, not answering", dot: "bg-neutral-400" },
  pending: { text: "Approved, not answering yet", dot: "bg-warning" },
};

// Words in the shell. The layout passes them in the user's language; English is the default.
export type NavLabels = {
  status: Record<LineStatus, string>;
  home: string;
  menu: string;
  main: string;
  quick: string;
  closeMenu: string;
  new: string;
  admin: string;
  more: string;
  tabs: Record<string, string>;
  search?: string;
  keypad?: string;
  account?: string;
};
const ENGLISH: NavLabels = {
  status: { live: STATUS.live.text, draft: STATUS.draft.text, pending: STATUS.pending.text },
  home: "HAJIB.AI, home",
  menu: "Menu",
  main: "Main",
  quick: "Quick",
  closeMenu: "Close menu",
  new: "new",
  admin: "Platform admin",
  more: "More",
  tabs: {},
};

// The app shell. Wide screens: a fixed sidebar with the pages in groups (Inbox, Receptionist,
// Account). Phones and tablets: a slim top bar, a tab bar at the bottom for the four places people
// go every day, and "More" opens the full menu as a drawer.
export function AppNav({
  orgName,
  groups,
  status,
  admin,
  trial,
  account,
  labels = ENGLISH,
}: {
  orgName: string;
  groups: NavGroup[];
  status: LineStatus;
  admin: boolean;
  trial: React.ReactNode;
  account: React.ReactNode;
  labels?: NavLabels;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  // A new page closes the menu.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    // Focus moves into the menu when it opens, so keyboard users land on it.
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const matches = (href: string) => (href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  // Exact match wins, so "Greeting and voice" (/dashboard/settings) is not lit on its sibling pages.
  const all = groups.flatMap((g) => g.items);
  const exact = all.find((i) => i.href === pathname)?.href;
  const active = (item: NavItem) =>
    exact ? item.href === exact : !item.exclude?.some(matches) && (matches(item.href) || !!item.also?.some(matches));
  const messages = all.find((i) => i.href === "/dashboard/messages");
  const callsItem = all.find((i) => i.href === "/dashboard/calls");
  const s = { dot: STATUS[status].dot, text: labels.status[status] };
  const tab = (href: string, english: string) => labels.tabs[href] ?? english;

  const tabs: Array<{ href: string; label: string; icon: IconName; on: boolean; badge?: number; badgeLabel?: string; badgeTone?: "warning" }> = [
    { href: "/dashboard", label: tab("/dashboard", "Home"), icon: "home", on: pathname === "/dashboard" },
    { href: "/dashboard/calls", label: tab("/dashboard/calls", "Calls"), icon: "phone", on: matches("/dashboard/calls"), badge: callsItem?.badge, badgeLabel: callsItem?.badgeLabel, badgeTone: callsItem?.badgeTone },
    { href: "/dashboard/messages", label: tab("/dashboard/messages", "Messages"), icon: "inbox", on: matches("/dashboard/messages"), badge: messages?.badge },
    {
      href: "/dashboard/settings",
      label: tab("/dashboard/settings", "Receptionist"),
      icon: "voice",
      on: (matches("/dashboard/settings") && !matches("/dashboard/settings/team") && !matches("/dashboard/settings/phone")) || matches("/dashboard/knowledge"),
    },
  ];

  const initials = orgName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "H";
  const railItems = all.filter((i) => i.href !== "/dashboard/number");
  const settingsItem = all.find((i) => i.href === "/dashboard/number");

  return (
    <>
      {/* Wide screens: a full-width top bar, then a rail of icons down the side. */}
      <header className="fixed inset-x-0 top-0 z-30 hidden h-14 items-center gap-4 bg-teal-800 px-3 text-white lg:flex">
        <Link href="/dashboard" aria-label={labels.home} className={`flex min-w-0 items-center gap-3 rounded-lg pe-2 ${focus}`}>
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-[13px] font-semibold tracking-wide" dir="auto">
            {initials}
            <span aria-hidden className={`absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full border-2 border-teal-800 ${s.dot}`} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-semibold leading-tight tracking-[-0.01em]" dir="auto">{orgName}</span>
            <span className="block truncate text-[11px] leading-tight text-white/70">{s.text}</span>
          </span>
        </Link>
        <form action="/dashboard/contacts" role="search" className="mx-auto w-full max-w-xl">
          <label className="relative block">
            <span className="sr-only">{labels.search ?? "Search"}</span>
            <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/70" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" /></svg>
            <input
              name="q"
              type="search"
              placeholder={labels.search ?? "Search"}
              className="h-9 w-full rounded-full bg-white/15 ps-9 pe-4 text-[14px] text-white placeholder:text-white/70 focus:bg-white focus:text-carbon focus:placeholder:text-neutral-400 focus:outline-none"
            />
          </label>
        </form>
        <Link
          href="/dashboard/dialer"
          aria-label={labels.keypad ?? "Keypad"}
          title={labels.keypad ?? "Keypad"}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-teal-800 hover:bg-teal-50 ${focus}`}
        >
          <Icon name="dialpad" className="h-[18px] w-[18px]" />
        </Link>
        <details className="group relative shrink-0">
          <summary className={`flex h-9 cursor-pointer list-none items-center rounded-full bg-white/15 px-3 text-[13px] font-medium hover:bg-white/25 [&::-webkit-details-marker]:hidden ${focus}`}>
            {labels.account ?? "Account"}
          </summary>
          <div className="absolute end-0 top-11 w-72 rounded-xl border border-neutral-200 bg-white p-3 text-carbon shadow-xl">
            {trial}
            <div className={trial ? "mt-3" : ""}>{account}</div>
          </div>
        </details>
      </header>

      <nav aria-label={labels.main} className="fixed bottom-0 start-0 top-14 z-20 hidden w-[84px] flex-col border-e border-neutral-200 bg-neutral-50 py-2 lg:flex">
        <ul className="flex-1 space-y-0.5 overflow-y-auto">
          {railItems.map((item) => (
            <li key={item.href}><RailLink item={item} on={active(item)} newLabel={labels.new} /></li>
          ))}
        </ul>
        <ul className="space-y-0.5 border-t border-neutral-200 pt-2">
          {admin ? (
            <li><RailLink item={{ href: "/admin", label: labels.admin, icon: "shield" }} on={false} newLabel={labels.new} /></li>
          ) : null}
          {settingsItem ? <li><RailLink item={settingsItem} on={active(settingsItem)} newLabel={labels.new} /></li> : null}
        </ul>
      </nav>

      {/* Phone and tablet top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-neutral-200 bg-white/90 px-4 backdrop-blur-md lg:hidden">
        <Link href="/dashboard" aria-label={labels.home} className={`rounded p-1 ${focus}`}>
          <CompactMark className="h-4 w-auto text-carbon" />
        </Link>
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold" dir="auto">{orgName}</span>
        <span className="flex items-center gap-1.5 text-xs text-neutral-600">
          <span aria-hidden className={`h-2 w-2 rounded-full ${s.dot} ${status === "live" ? "hj-pulse" : ""}`} />
          <span className="max-sm:sr-only">{s.text}</span>
        </span>
      </header>

      {open ? <div aria-hidden className="hj-fade fixed inset-0 z-40 bg-carbon/30 backdrop-blur-[2px] lg:hidden" onClick={() => setOpen(false)} /> : null}

      <aside
        id="app-sidebar"
        aria-label={labels.menu}
        className={`fixed inset-y-0 start-0 z-50 flex w-[17rem] flex-col border-e border-neutral-200 bg-white transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.2,0,0,1)] lg:hidden ${
          open ? "translate-x-0 shadow-2xl" : "max-lg:invisible max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 px-4 pb-3 pt-4">
          <Link href="/dashboard" aria-label={labels.home} className={`flex h-9 w-9 items-center justify-center rounded-lg bg-carbon ${focus}`}>
            <CompactMark className="h-3.5 w-auto text-white" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-semibold tracking-[-0.01em]" dir="auto">{orgName}</div>
            <div className="flex items-center gap-1.5 text-xs text-neutral-600">
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${s.dot} ${status === "live" ? "hj-pulse" : ""}`} />
              {s.text}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-neutral-100 lg:hidden ${focus}`}
          >
            <Icon name="close" />
            <span className="sr-only">{labels.closeMenu}</span>
          </button>
        </div>

        <nav aria-label={labels.main} className="flex-1 overflow-y-auto px-3 pb-4">
          {groups.map((group, gi) => (
            <div key={gi} className={gi ? "mt-5" : "mt-2"}>
              {group.label ? <div className="mb-1 px-3 text-xs font-medium text-neutral-500">{group.label}</div> : null}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const on = active(item);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={on ? "page" : undefined}
                        className={`group flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] transition-colors ${focus} ${
                          on ? "bg-neutral-100 font-medium text-carbon" : "text-neutral-700 hover:bg-neutral-50 hover:text-carbon"
                        }`}
                      >
                        <Icon name={item.icon} className={on ? "text-carbon" : "text-neutral-500 group-hover:text-neutral-700"} />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.badge ? (
                          <span className={`min-w-5 rounded-full px-1.5 py-px text-center text-[11px] font-semibold tabular-nums ${item.badgeTone === "warning" ? "bg-warning-subtle text-warning-text" : "bg-teal-500 text-carbon"}`}>
                            {item.badge > 99 ? "99+" : item.badge}
                            <span className="sr-only"> {item.badgeLabel ?? labels.new}</span>
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {admin ? (
            <div className="mt-5 border-t border-neutral-200 pt-4">
              <Link href="/admin" className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium text-carbon hover:bg-neutral-50 ${focus}`}>
                <Icon name="shield" className="text-neutral-500" />
                {labels.admin}
              </Link>
            </div>
          ) : null}
        </nav>

        <div className="space-y-3 border-t border-neutral-200 p-3 max-lg:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          {trial}
          {account}
        </div>
      </aside>

      {/* Phone and tablet tab bar */}
      <nav
        aria-label={labels.quick}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((t) => (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={t.on ? "page" : undefined}
                className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${focus} ${t.on ? "font-semibold text-carbon" : "text-neutral-500"}`}
              >
                <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${t.on ? "bg-neutral-100" : ""}`}>
                  <Icon name={t.icon} className="h-5 w-5" />
                </span>
                {t.label}
                {t.badge ? (
                  <span className={`absolute end-[calc(50%-1.4rem)] top-2 min-w-4 rounded-full px-1 text-center text-[10px] font-semibold leading-4 ${t.badgeTone === "warning" ? "bg-warning-subtle text-warning-text ring-1 ring-white" : "bg-teal-500 text-carbon"}`}>
                    {t.badge > 9 ? "9+" : t.badge}
                    <span className="sr-only"> {t.badgeLabel ?? labels.new}</span>
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="app-sidebar"
              className={`flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] text-neutral-500 ${focus}`}
            >
              <span className="flex h-7 w-12 items-center justify-center rounded-full">
                <Icon name="menu" className="h-5 w-5" />
              </span>
              {labels.more}
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}

function RailLink({ item, on, newLabel }: { item: NavItem; on: boolean; newLabel: string }) {
  return (
    <Link
      href={item.href}
      aria-current={on ? "page" : undefined}
      className={`relative mx-1.5 flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center text-[11.5px] leading-tight transition-colors ${focus} ${
        on ? "bg-teal-50 font-semibold text-teal-800" : "text-neutral-700 hover:bg-neutral-100 hover:text-carbon"
      }`}
    >
      <Icon name={item.icon} className="h-[22px] w-[22px]" />
      <span className="line-clamp-2">{item.label}</span>
      {item.badge ? (
        <span className={`absolute start-[calc(50%+2px)] top-1 min-w-[18px] rounded-full px-1 text-center text-[10.5px] font-semibold leading-[18px] tabular-nums ring-2 ring-neutral-50 ${item.badgeTone === "warning" ? "bg-warning text-white" : "bg-teal-600 text-white"}`}>
          {item.badge > 99 ? "99+" : item.badge}
          <span className="sr-only"> {item.badgeLabel ?? newLabel}</span>
        </span>
      ) : null}
    </Link>
  );
}

export const ICONS = {
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  people: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  home: "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  inbox: "M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z",
  phone: "M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  voice: "M12 4v16M8 8v8M16 8v8M4 11v2M20 11v2",
  dialpad: "M5.5 4.5h1M11.5 4.5h1M17.5 4.5h1M5.5 10.5h1M11.5 10.5h1M17.5 10.5h1M5.5 16.5h1M11.5 16.5h1M17.5 16.5h1M11.5 21h1",
  book: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  route: "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h6M18 9v6a4 4 0 0 1-4 4H8",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  team: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  hash: "M9 4 7 20M17 4l-2 16M4 9h16M3 15h16",
  card: "M3 6h18v12H3zM3 10h18M7 15h4",
  shield: "M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z",
  key: "M14 10a4 4 0 1 0-3.5 3.97L9 15.5V18H6.5v2.5H4V18l6.03-6.03M15.5 8.5h.01",
  code: "M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
};

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`h-[18px] w-[18px] shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}
