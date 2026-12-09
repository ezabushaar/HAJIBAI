"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Tabs that are links: each tab is its own page, so the back button and shared links work.
export function TabNav({ label, tabs }: { label: string; tabs: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto border-b border-neutral-200 px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-6 text-sm">
        {tabs.map((tab) => {
          const on = pathname === tab.href;
          return (
            <li key={tab.href} className="shrink-0">
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={`-mb-px block border-b-2 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  on ? "border-carbon font-medium text-carbon" : "border-transparent text-neutral-600 hover:border-neutral-300 hover:text-carbon"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
