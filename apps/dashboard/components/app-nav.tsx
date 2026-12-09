"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CompactMark } from "@/components/brand-mark";

export type NavItem = { href: string; label: string; icon: IconName; badge?: number };
// The words of the shell itself, in the dashboard's language. They come from the server.
export type NavLabels = { openMenu: string; closeMenu: string; home: string; tagline: string; main: string; new: string; admin: string };
type IconName = keyof typeof ICONS;

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";

// The app shell: a fixed sidebar on wide screens, a top bar with a slide-in menu on phones and
// tablets in portrait. The trial card and the sign-out form come from the server as slots.
export function AppNav({
  orgName,
  items,
  admin,
  labels,
  trial,
  account,
}: {
  orgName: string;
  items: NavItem[];
  admin: boolean;
  labels: NavLabels;
  trial: React.ReactNode;
  account: React.ReactNode;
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
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const active = (href: string) => (href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-neutral-200 bg-white/95 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="app-sidebar"
          className={`-ms-2 inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-neutral-100 ${focus}`}
        >
          <Icon name="menu" />
          <span className="sr-only">{labels.openMenu}</span>
        </button>
        <Link href="/dashboard" aria-label={labels.home} className={`rounded p-1 ${focus}`}>
          <CompactMark className="h-4 w-auto text-carbon" />
        </Link>
        <span className="min-w-0 truncate text-sm font-semibold" dir="auto">{orgName}</span>
      </header>

      {open ? <div aria-hidden className="fixed inset-0 z-40 bg-carbon/40 lg:hidden" onClick={() => setOpen(false)} /> : null}

      <aside
        id="app-sidebar"
        className={`fixed inset-y-0 start-0 z-50 flex w-64 flex-col border-e border-neutral-200 bg-neutral-25 transition-[transform,visibility] duration-200 lg:z-20 lg:translate-x-0 ${
          open ? "translate-x-0 shadow-xl" : "max-lg:invisible max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center gap-3 border-b border-neutral-200 px-4 lg:h-16">
          <Link href="/dashboard" aria-label={labels.home} className={`rounded p-1 ${focus}`}>
            <CompactMark className="h-[18px] w-auto text-carbon" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold tracking-[-0.01em]" dir="auto">{orgName}</div>
            <div className="text-xs text-slate">{labels.tagline}</div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-md hover:bg-neutral-100 lg:hidden ${focus}`}
          >
            <Icon name="close" />
            <span className="sr-only">{labels.closeMenu}</span>
          </button>
        </div>

        <nav aria-label={labels.main} className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-0.5">
            {items.map((item) => {
              const on = active(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={`flex h-9 items-center gap-3 rounded-md px-2.5 text-sm ${focus} ${
                      on ? "bg-white font-medium text-carbon shadow-[0_0_0_1px_var(--color-neutral-200)]" : "text-neutral-700 hover:bg-neutral-100 hover:text-carbon"
                    }`}
                  >
                    <Icon name={item.icon} className={on ? "text-carbon" : "text-neutral-500"} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge ? (
                      <span className="rounded-full bg-carbon px-1.5 py-px font-mono text-[11px] tabular-nums text-white">
                        {item.badge}
                        <span className="sr-only"> {labels.new}</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
          {admin ? (
            <div className="mt-6 border-t border-neutral-200 pt-4">
              <Link href="/admin" className={`flex h-9 items-center gap-3 rounded-md px-2.5 text-sm font-medium text-carbon hover:bg-neutral-100 ${focus}`}>
                <Icon name="shield" className="text-neutral-500" />
                {labels.admin}
              </Link>
            </div>
          ) : null}
        </nav>

        <div className="space-y-3 border-t border-neutral-200 p-3">
          {trial}
          {account}
        </div>
      </aside>
    </>
  );
}

const ICONS = {
  home: "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  inbox: "M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z",
  phone: "M5 4h3.5l1.5 4.5-2 1.5a11 11 0 0 0 6 6l1.5-2L20 15.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z",
  voice: "M12 4v16M8 8v8M16 8v8M4 11v2M20 11v2",
  book: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10",
  hash: "M9 4 7 20M17 4l-2 16M4 9h16M3 15h16",
  card: "M3 6h18v12H3zM3 10h18M7 15h4",
  shield: "M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
};

function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`h-[18px] w-[18px] shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}
