import { pill } from "@/components/ui";

// Contact stages, in the order a relationship usually moves.
export const STAGES = ["new", "lead", "customer", "vip", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const stagePill: Record<string, string> = {
  new: pill.idle,
  lead: pill.live,
  customer: pill.success,
  vip: pill.warning,
  lost: pill.idle,
};
