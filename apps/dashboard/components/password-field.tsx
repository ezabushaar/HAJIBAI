"use client";

import { useState } from "react";
import { input, label as labelClass } from "@/components/ui";

// A password box with a Show button and, for new passwords, a live check of the length rule.
export function PasswordField({
  id,
  name,
  label,
  autoComplete,
  showLabel,
  hideLabel,
  rule,
  ruleMet,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  showLabel: string;
  hideLabel: string;
  rule?: string; // shown under a new password, e.g. "At least 10 characters"
  ruleMet?: string;
}) {
  const [shown, setShown] = useState(false);
  const [value, setValue] = useState("");
  const ok = value.length >= 10;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="relative mt-1.5">
        <input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          required
          autoComplete={autoComplete}
          minLength={autoComplete === "new-password" ? 10 : undefined}
          maxLength={72}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-describedby={rule ? `${id}-rule` : undefined}
          className={`${input} h-12 pe-20`}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
          aria-controls={id}
          className="absolute inset-y-1.5 end-1.5 rounded-full px-3 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-carbon focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          {shown ? hideLabel : showLabel}
        </button>
      </div>
      {rule ? (
        <p id={`${id}-rule`} className={`mt-1.5 flex items-center gap-1.5 text-xs transition-colors ${ok ? "text-teal-700" : "text-neutral-600"}`}>
          <span
            aria-hidden
            className={`inline-flex h-4 w-4 items-center justify-center rounded-full transition-all duration-300 ${ok ? "scale-100 bg-teal-500 text-carbon" : "scale-90 bg-neutral-200 text-transparent"}`}
          >
            <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="m4 8.5 2.5 2.5L12 5.5" />
            </svg>
          </span>
          {ok && ruleMet ? ruleMet : rule}
        </p>
      ) : null}
    </div>
  );
}
