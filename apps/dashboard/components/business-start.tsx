"use client";

import { useState } from "react";
import { greetingFor } from "@/lib/core/greeting";
import { input, label } from "@/components/ui";

export type BusinessKind = { value: string; name: string; hint: string; icon: string };

// The first setup step: pick the kind of business on big cards, type the name, and hear (read)
// the greeting callers will get, updating as you type.
export function BusinessStart({
  kinds,
  locale,
  text,
  zoneSelect,
  defaultName = "",
}: {
  defaultName?: string;
  kinds: BusinessKind[];
  locale: "en" | "ar";
  text: {
    kind: string;
    name: string;
    nameHint: string;
    website: string;
    websiteHint: string;
    zone: string;
    preview: string;
    previewEmpty: string;
  };
  zoneSelect: React.ReactNode;
}) {
  const [kind, setKind] = useState("restaurant");
  const [name, setName] = useState(defaultName);
  const greeting = name.trim().length >= 2 ? greetingFor(locale, name.trim(), kind) : null;
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className={label}>{text.kind}</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {kinds.map((k) => (
            <label
              key={k.value}
              className="group relative flex cursor-pointer flex-col gap-1 rounded-2xl border border-neutral-200 bg-white p-3.5 transition-[border-color,box-shadow,transform] duration-200 hover:border-neutral-400 active:scale-[0.98] has-checked:border-carbon has-checked:shadow-[0_0_0_1px_var(--color-carbon)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600"
            >
              <input type="radio" name="business_type" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
              <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 text-neutral-500 transition-colors group-has-checked:text-teal-600" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                <path d={k.icon} />
              </svg>
              <span className="text-sm font-medium leading-snug">{k.name}</span>
              <span className="text-xs leading-snug text-neutral-500">{k.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="name" className={label}>{text.name}</label>
        <input
          id="name"
          name="name"
          dir="auto"
          required
          minLength={2}
          maxLength={80}
          autoComplete="organization"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${input} mt-1 h-12`}
        />
        <p className="mt-1 text-xs text-neutral-600">{text.nameHint}</p>
      </div>

      <div aria-live="polite" className="overflow-hidden rounded-2xl bg-carbon p-5 text-white">
        <div className="flex items-center gap-2 text-xs font-medium text-white/60">
          <span className="flex items-end gap-[3px]" aria-hidden dir="ltr">
            {[8, 14, 10, 16, 9].map((h, i) => (
              <span key={i} className={`w-[3px] rounded-full bg-teal-400 ${greeting ? "hj-voice-bar" : ""}`} style={{ height: `${h}px`, animationDelay: `${i * -0.18}s` }} />
            ))}
          </span>
          {text.preview}
        </div>
        <p key={greeting ? "on" : "off"} dir="auto" className={`hj-fade mt-3 text-[17px] leading-relaxed ${greeting ? "text-white" : "text-white/40"}`}>
          {greeting ?? text.previewEmpty}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="website" className={label}>{text.website}</label>
          <input
            id="website"
            name="website"
            maxLength={300}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="url"
            placeholder="example.com"
            dir="ltr"
            className={`${input} mt-1`}
          />
          <p className="mt-1 text-xs text-neutral-600">{text.websiteHint}</p>
        </div>
        <div>
          <label htmlFor="timezone" className={label}>{text.zone}</label>
          {zoneSelect}
        </div>
      </div>
    </div>
  );
}
