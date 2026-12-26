"use client";

import { useMemo, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, btnSmall, input } from "@/components/ui";

// The week of one schedule (Office, Masjid...) edited in place and saved once: a switch per day,
// up to two time ranges a day, quick presets and "copy to all days". Times are 24-hour strings
// ("09:00"); the time inputs show them in the viewer's own clock style.
export type Range = { opens: string; closes: string };
export type Week = Range[][]; // index 0 = Monday ... 6 = Sunday

type Text = {
  days: string[];
  quick: string;
  presets: [string, string, string, string];
  copyAll: string;
  addTime: string;
  removeTime: string;
  to: string;
  closed: string;
  save: string;
  saving: string;
  badTime: string;
  dayOn: string[]; // "Monday open" etc, for the switches
};

const NINE_FIVE: Range = { opens: "09:00", closes: "17:00" };

export function WeekEditor({
  label,
  initial,
  text,
  action,
  canEdit,
}: {
  label: string;
  initial: Week;
  text: Text;
  action: (formData: FormData) => void | Promise<void>;
  canEdit: boolean;
}) {
  const [week, setWeek] = useState<Week>(initial);
  // The times a day goes back to when it is switched on again.
  const [memory, setMemory] = useState<Week>(initial.map((d) => (d.length ? d : [NINE_FIVE])));
  const bad = useMemo(() => week.some((d) => d.some((r) => !(r.opens && r.closes && r.opens < r.closes))), [week]);

  const set = (fn: (w: Week) => Week) => setWeek((w) => fn(w.map((d) => d.map((r) => ({ ...r })))));
  const preset = (i: number) =>
    set(() =>
      [0, 1, 2, 3, 4, 5, 6].map((d) => {
        if (i === 0) return d < 5 ? [{ ...NINE_FIVE }] : [];
        if (i === 1) return [{ ...NINE_FIVE }];
        if (i === 2) return [{ opens: "00:00", closes: "23:59" }];
        return [];
      }),
    );
  const toggle = (d: number) =>
    set((w) => {
      if (w[d]!.length) {
        setMemory((m) => m.map((x, i) => (i === d ? w[d]!.map((r) => ({ ...r })) : x)));
        w[d] = [];
      } else w[d] = memory[d]!.map((r) => ({ ...r }));
      return w;
    });
  const edit = (d: number, r: number, key: keyof Range, value: string) =>
    set((w) => {
      w[d]![r]![key] = value;
      return w;
    });

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="label" value={label} />
      <input type="hidden" name="days" value={JSON.stringify(week)} />
      {canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="me-1 text-sm font-medium text-slate">{text.quick}</span>
          {text.presets.map((p, i) => (
            <button key={p} type="button" onClick={() => preset(i)} className={btnSmall}>
              {p}
            </button>
          ))}
        </div>
      ) : null}
      <ul className="divide-y divide-neutral-200 rounded-3xl border border-[#e6ecec] bg-white">
        {week.map((ranges, d) => {
          const open = ranges.length > 0;
          return (
            <li key={d} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
              <button
                type="button"
                role="switch"
                aria-checked={open}
                aria-label={text.dayOn[d]}
                disabled={!canEdit}
                onClick={() => toggle(d)}
                className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${open ? "justify-end bg-teal-500" : "justify-start bg-neutral-300"}`}
              >
                <span className="block h-6 w-6 rounded-full bg-white shadow" />
              </button>
              <span className="w-24 shrink-0 text-[15px] font-semibold">{text.days[d]}</span>
              {open ? (
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {ranges.map((r, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        aria-label={`${text.days[d]} ${i + 1}`}
                        value={r.opens}
                        disabled={!canEdit}
                        onChange={(e) => edit(d, i, "opens", e.target.value)}
                        className={`${input} w-36 py-2`}
                      />
                      <span className="text-sm text-slate">{text.to}</span>
                      <input
                        type="time"
                        aria-label={`${text.days[d]} ${i + 1} ${text.to}`}
                        value={r.closes}
                        disabled={!canEdit}
                        onChange={(e) => edit(d, i, "closes", e.target.value)}
                        className={`${input} w-36 py-2 ${r.opens && r.closes && r.opens >= r.closes ? "border-danger-text" : ""}`}
                      />
                      {canEdit && i > 0 ? (
                        <button type="button" onClick={() => set((w) => (w[d]!.splice(i, 1), w))} className={btnSmall} aria-label={text.removeTime}>
                          ×
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <span className="flex-1 text-[15px] text-neutral-600">{text.closed}</span>
              )}
              {canEdit && open ? (
                <div className="flex gap-2 sm:ms-auto">
                  {ranges.length < 2 ? (
                    <button
                      type="button"
                      onClick={() => set((w) => (w[d]!.push({ opens: "14:00", closes: "17:00" }), w))}
                      className={btnSmall}
                    >
                      {text.addTime}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => set((w) => w.map(() => w[d]!.map((r) => ({ ...r }))))}
                    className={btnSmall}
                  >
                    {text.copyAll}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {bad ? <p className="text-sm text-danger-text">{text.badTime}</p> : null}
      {canEdit ? (
        <SubmitButton className={bad ? btnQuiet : btn} pendingText={text.saving} disabled={bad}>
          {text.save}
        </SubmitButton>
      ) : null}
    </form>
  );
}
