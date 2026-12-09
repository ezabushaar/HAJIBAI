"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { panel } from "@/components/ui";
import { VoicePreview } from "@/components/voice-preview";
import { groupOf, VOICE_GROUPS, VOICES, type VoiceGroup } from "@/lib/core/voices";

// The voice list, split into tabs so it fits on one screen. Every radio button stays in the form,
// only the other tab is hidden, so "Save voice" always sends the voice that is picked, whichever
// tab is open. The saved voice's tab opens first, and the pick is named above the tabs.
export function VoicePicker({ saved }: { saved: string }) {
  const [picked, setPicked] = useState(saved);
  const [tab, setTab] = useState<VoiceGroup>(groupOf(saved));
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pickedName = VOICES.find((v) => v.key === picked)?.name;

  // Arrow keys move between tabs, as screen reader users expect from a tab list.
  function onKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = (index + (e.key === "ArrowRight" ? 1 : -1) + VOICE_GROUPS.length) % VOICE_GROUPS.length;
    setTab(VOICE_GROUPS[next]!.key);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Voices by language" className="flex w-max gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
          {VOICE_GROUPS.map((g, i) => {
            const on = tab === g.key;
            const count = VOICES.filter((v) => v.group === g.key).length;
            return (
              <button
                key={g.key}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`voice-tab-${g.key}`}
                aria-selected={on}
                aria-controls={`voice-panel-${g.key}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setTab(g.key)}
                onKeyDown={(e) => onKey(e, i)}
                className={`rounded-md px-3 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  on ? "bg-white font-medium text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.08)]" : "text-neutral-600 hover:text-carbon"
                }`}
              >
                {g.label} <span className="text-neutral-500">{count}</span>
              </button>
            );
          })}
        </div>
        {pickedName ? <p className="text-sm text-slate" aria-live="polite">Picked: <span className="font-medium text-carbon">{pickedName}</span></p> : null}
      </div>

      <fieldset>
        <legend className="sr-only">Voice</legend>
        {VOICE_GROUPS.map((g) => (
          <div
            key={g.key}
            role="tabpanel"
            id={`voice-panel-${g.key}`}
            aria-labelledby={`voice-tab-${g.key}`}
            hidden={tab !== g.key}
            className="grid gap-2 sm:grid-cols-2"
          >
            {VOICES.filter((v) => v.group === g.key).map((v) => (
              <label
                key={v.key}
                className={`${panel} flex cursor-pointer items-start gap-3 p-3 hover:border-neutral-400 has-checked:border-carbon has-checked:shadow-[0_0_0_1px_var(--color-carbon)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600`}
              >
                <input
                  type="radio"
                  name="voice"
                  value={v.key}
                  defaultChecked={saved === v.key}
                  onChange={() => setPicked(v.key)}
                  className="mt-1 h-4 w-4 accent-carbon"
                />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{v.name}</span>
                  <span className="block text-xs text-slate">{v.note}</span>
                  <span className="mt-2 block"><VoicePreview voice={v.key} name={v.name} /></span>
                </span>
              </label>
            ))}
          </div>
        ))}
      </fieldset>
    </div>
  );
}
