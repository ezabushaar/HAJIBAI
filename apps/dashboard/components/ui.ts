// Shared class strings, following the HAJIB.AI component library: primary actions are Carbon,
// teal is kept for live and brand moments, inputs carry a Slate border, focus is a teal ring.
// Surfaces: the app canvas is a soft grey, content sits on white panels with a hairline border.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const base = `inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const btn = `${base} bg-carbon text-white shadow-[0_1px_0_rgba(255,255,255,0.1)_inset,0_6px_16px_-8px_rgba(11,16,21,0.55)] hover:bg-graphite`;
export const btnQuiet = `${base} border border-neutral-200 bg-white text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] hover:border-neutral-300 hover:bg-neutral-50`;
// "Go live" and nothing else: the one teal button. Carbon text, because white on teal fails contrast.
export const btnAccent = `${base} bg-teal-500 text-carbon hover:bg-teal-400`;
// Destructive staff actions only (the admin panel's Suspend). White on danger-text passes contrast.
export const btnDanger = `${base} bg-danger-text text-white hover:bg-danger`;
export const btnSmall = `inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 text-[13px] font-medium text-carbon transition-colors hover:border-neutral-300 hover:bg-neutral-50 active:scale-[0.98] ${focus}`;
export const input =
  "w-full rounded-xl border border-neutral-400 bg-white px-3.5 py-2.5 text-[15px] text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] transition-colors placeholder:text-neutral-400 hover:border-neutral-500 focus:border-carbon focus:outline-2 focus:outline-offset-2 focus:outline-teal-600";
export const label = "block text-sm font-medium text-carbon";
export const panel = "rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(11,16,21,0.04),0_8px_24px_-16px_rgba(11,16,21,0.08)]";
export const link = `text-teal-700 underline underline-offset-2 hover:text-teal-800 ${focus}`;
export const overline = "text-xs font-medium text-slate";
export const mono = "font-mono tabular-nums";

const pillBase = "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium";
export const pill = {
  live: `${pillBase} bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200`,
  success: `${pillBase} bg-success-subtle text-success-text`,
  warning: `${pillBase} bg-warning-subtle text-warning-text`,
  danger: `${pillBase} bg-danger-subtle text-danger-text`,
  idle: `${pillBase} bg-neutral-100 text-neutral-700`,
};

// A segmented switch made of links (period pickers, To do / Done).
export const segment = "flex w-fit gap-1 rounded-full bg-neutral-100 p-1 text-sm";
export const segmentItem = (on: boolean) =>
  `shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors ${focus} ${on ? "bg-white font-medium text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.08)]" : "text-neutral-600 hover:text-carbon"}`;
