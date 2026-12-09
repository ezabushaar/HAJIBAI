// Shared class strings so every screen uses the same controls.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pen";

export const btn = `inline-flex items-center justify-center rounded-md bg-pen px-4 py-2.5 text-sm font-medium text-white hover:bg-pen-deep disabled:opacity-50 ${focus}`;
export const btnQuiet = `inline-flex items-center justify-center rounded-md border border-rule bg-sheet px-4 py-2.5 text-sm font-medium text-ink hover:border-ink-soft ${focus}`;
export const btnSmall = `inline-flex items-center justify-center rounded-md border border-rule bg-sheet px-2.5 py-1 text-sm text-ink hover:border-ink-soft ${focus}`;
export const input =
  "w-full rounded-md border border-rule bg-sheet px-3 py-2.5 text-ink placeholder:text-ink-soft/70 focus:border-pen focus:outline-none focus:ring-2 focus:ring-pen/25";
export const label = "block text-sm font-medium text-ink";
export const panel = "rounded-lg border border-rule bg-sheet";
export const link = `text-pen underline underline-offset-2 hover:text-pen-deep ${focus}`;
