// Shared class strings, following the HAJIB.AI component library: primary actions are Carbon,
// teal is kept for live and brand moments, inputs carry a Slate border, focus is a teal ring.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const base = `inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const btn = `${base} bg-carbon text-white hover:bg-graphite`;
export const btnQuiet = `${base} border border-neutral-300 bg-white text-carbon hover:bg-neutral-50`;
// "Go live" and nothing else: the one teal button. Carbon text, because white on teal fails contrast.
export const btnAccent = `${base} bg-teal-500 text-carbon hover:bg-teal-400`;
// Destructive staff actions only (the admin panel's Suspend). White on danger-text passes contrast.
export const btnDanger = `${base} bg-danger-text text-white hover:bg-danger`;
export const btnSmall = `inline-flex h-8 items-center justify-center rounded-md border border-neutral-300 bg-white px-2.5 text-[13px] font-medium text-carbon hover:bg-neutral-50 ${focus}`;
export const input =
  "w-full rounded-md border border-neutral-500 bg-white px-3 py-2 text-[15px] text-carbon placeholder:text-neutral-400 focus:border-carbon focus:outline-2 focus:outline-offset-2 focus:outline-teal-600";
export const label = "block text-sm font-medium text-carbon";
export const panel = "rounded-lg border border-neutral-200 bg-white";
export const link = `text-teal-700 underline underline-offset-2 hover:text-teal-800 ${focus}`;
export const overline = "font-mono text-[11px] uppercase tracking-[0.08em] text-neutral-600";
export const mono = "font-mono tabular-nums";

const pillBase = "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium";
export const pill = {
  live: `${pillBase} bg-teal-50 text-teal-800`,
  success: `${pillBase} bg-success-subtle text-success-text`,
  warning: `${pillBase} bg-warning-subtle text-warning-text`,
  danger: `${pillBase} bg-danger-subtle text-danger-text`,
  idle: `${pillBase} bg-neutral-100 text-neutral-700`,
};
