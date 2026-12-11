// Shared class strings, Direction F ("alive, teal"): the main action is a teal pill with Carbon
// text (white on teal fails contrast), quiet actions are soft grey pills, active filters are
// Carbon. Surfaces are white with large rounded corners on a mint-tinted canvas.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const base = `inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const btn = `${base} bg-teal-500 text-carbon shadow-[0_8px_20px_-10px_rgba(0,184,156,0.7)] hover:bg-teal-400`;
export const btnQuiet = `${base} bg-[#eef2f2] text-carbon hover:bg-[#e3e9e9]`;
// Call back and Go live: the same teal as the main action.
export const btnAccent = btn;
// Destructive staff actions only (the admin panel's Suspend). White on danger-text passes contrast.
export const btnDanger = `${base} bg-danger-text text-white hover:bg-danger`;
export const btnSmall = `inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#eef2f2] px-3.5 text-[13px] font-medium text-carbon transition-colors hover:bg-[#e3e9e9] active:scale-[0.98] ${focus}`;
export const input =
  "w-full rounded-2xl border border-neutral-300 bg-white px-4 py-3 text-[15px] text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] transition-colors placeholder:text-neutral-400 hover:border-neutral-500 focus:border-carbon focus:outline-2 focus:outline-offset-2 focus:outline-teal-600";
export const label = "block text-sm font-medium text-carbon";
export const panel = "rounded-3xl border border-[#e6ecec] bg-white";
// Tinted stat card (Direction F): mint for the receptionist's numbers, cool grey for the rest.
export const tile = "rounded-3xl bg-[#e3f6f1] p-5";
export const tileGrey = "rounded-3xl bg-[#eef1f3] p-5";
export const tileSoft = "rounded-3xl border border-[#e6ecec] bg-[#f6f9f9] p-5";
export const link = `text-teal-700 underline underline-offset-2 hover:text-teal-800 ${focus}`;
export const overline = "text-xs font-medium text-slate";
// The small label under a big figure in stat tiles ("WAITING", "ANSWERED").
export const caption = "text-[13px] font-medium uppercase tracking-[0.08em] text-neutral-600";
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
// Direction F: separate pills, the chosen one Carbon.
export const segment = "flex w-fit flex-wrap gap-2 text-[15px]";
export const segmentItem = (on: boolean) =>
  `shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-medium transition-colors ${focus} ${on ? "bg-carbon text-white" : "bg-[#eef2f2] text-carbon hover:bg-[#e3e9e9]"}`;
