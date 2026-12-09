"use client";

import { useEffect } from "react";

// Keyboard shortcuts for the inbox lists: j and k move between items, Enter opens the focused
// call, e marks the focused message done, and / jumps to search. Ignored while typing in a field.
export function InboxKeys() {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const items = [...document.querySelectorAll<HTMLElement>("[data-inbox-item]")];
      const at = items.findIndex((el) => el === document.activeElement || el.contains(document.activeElement));
      if (e.key === "j" || e.key === "k") {
        if (!items.length) return;
        e.preventDefault();
        const next = e.key === "j" ? Math.min(items.length - 1, at + 1) : Math.max(0, at === -1 ? 0 : at - 1);
        items[next]?.focus();
        items[next]?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "e" && at !== -1) {
        const done = items[at]?.querySelector<HTMLButtonElement>('button[value="done"]');
        if (done && !done.disabled) {
          e.preventDefault();
          done.click();
        }
      } else if (e.key === "/") {
        e.preventDefault();
        window.location.href = "/dashboard/search";
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <p className="mt-4 hidden text-xs text-slate lg:block">
      Shortcuts: <kbd className="font-mono">j</kbd> and <kbd className="font-mono">k</kbd> move, <kbd className="font-mono">Enter</kbd> opens,{" "}
      <kbd className="font-mono">e</kbd> marks a message done, <kbd className="font-mono">/</kbd> searches.
    </p>
  );
}
