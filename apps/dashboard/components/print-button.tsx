"use client";

import { btnSmall } from "@/components/ui";

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={`${btnSmall} print:hidden`}>
      {label}
    </button>
  );
}
