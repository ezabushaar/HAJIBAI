// Shared class strings, design v6: ink #0A1A1F, signal teal #00B89C, warm sand, white.
// One teal primary per region (dark ink text on teal, white on teal fails contrast). Secondary
// actions are quiet: white with a light border. One boundary per surface, no cards in cards,
// no shadows on static surfaces. Controls are 44px tall. Radius: controls 12, lists 16, hero 24.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const base = `inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-[background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const btn = `${base} bg-teal-500 text-[#04201B] hover:bg-teal-400`;
export const btnQuiet = `${base} border border-line bg-white text-ink hover:border-neutral-300`;
// Call back and Go live: the same teal as the main action.
export const btnAccent = btn;
// Destructive staff actions only (the admin panel's Suspend). White on danger-text passes contrast.
export const btnDanger = `${base} bg-danger-text text-white hover:bg-danger`;
// Small actions keep a 44px touch area on phones and tighten on wide screens.
export const btnSmall = `inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-[14px] font-medium text-ink transition-colors hover:border-neutral-300 active:scale-[0.97] lg:h-9 ${focus}`;
export const input =
  "w-full rounded-xl border border-[#768884] bg-white px-4 py-3 text-[15px] text-ink transition-colors placeholder:text-neutral-400 hover:border-neutral-500 focus:border-carbon focus:outline-2 focus:outline-offset-2 focus:outline-teal-600";
export const label = "block text-sm font-medium text-carbon";
export const panel = "rounded-2xl border border-line bg-white";
// Stat tiles: mint for the receptionist's numbers, canvas for the rest, sand for guidance.
export const tile = "rounded-2xl bg-mint p-5";
export const tileGrey = "rounded-2xl bg-canvas p-5";
export const tileSoft = "rounded-2xl border border-line bg-canvas p-5";
export const guide = "rounded-2xl bg-sand p-5";
export const link = `text-teal-700 underline underline-offset-2 hover:text-teal-800 ${focus}`;
export const overline = "text-xs font-medium text-slate";
// The small label under a big figure in stat tiles ("WAITING", "ANSWERED").
export const caption = "text-[13px] font-medium text-neutral-600";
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
// v6: separate chips, the chosen one ink; 44px tall for touch.
export const segment = "flex w-fit flex-wrap gap-2 text-[15px]";
export const segmentItem = (on: boolean) =>
  `inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 font-medium transition-colors ${focus} ${on ? "bg-ink text-white" : "border border-line bg-white text-ink hover:border-neutral-300"}`;
