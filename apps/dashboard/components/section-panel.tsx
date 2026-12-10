"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/app-nav";

type Item = { href: string; label: string; icon: IconName };
export type Section = { title: string; label: string; items: Item[]; also?: string[] };

const focus = "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-600";

// Wide screens only: the second column beside the rail, listing the pages of the section you are in
// (Receptionist or Settings). Pages outside a section get the full width.
export function SectionFrame({ sections, children }: { sections: Section[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const section = sections.find((s) => s.items.some((i) => i.href === pathname));
  if (!section) return <>{children}</>;
  return (
    <div className="lg:flex">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-64 shrink-0 overflow-y-auto border-e border-neutral-200 bg-neutral-50 lg:block">
        <div className="border-b border-neutral-200 px-5 pb-4 pt-6 text-[20px] font-semibold tracking-[-0.01em]">{section.title}</div>
        <nav aria-label={section.label} className="py-2">
          <ul>
            {section.items.map((item) => {
              const on = item.href === pathname;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={`flex h-11 items-center gap-3 px-5 text-[14px] transition-colors ${focus} ${on ? "bg-teal-50 font-medium text-teal-900" : "text-neutral-700 hover:bg-neutral-100 hover:text-carbon"}`}
                  >
                    <Icon name={item.icon} className={on ? "text-teal-700" : "text-neutral-500"} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
