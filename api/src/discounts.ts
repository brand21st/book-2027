import type { DiscountKind, Loyalty, LoyaltyTier } from "./types.js";

/** A one-off discount the guest hasn't used yet. */
export interface OpenDiscount { id: string; kind: DiscountKind; value: number; label: string; expiresOn: string | null }
/** id is null when it comes from a loyalty level. */
export interface MoneyOff { amount: number; label: string; id: string | null }

/** The highest level reached with this many completed stays. */
export const tierFor = (stays: number, { on, tiers }: Loyalty): LoyaltyTier | null =>
  on ? tiers.filter((t) => t.stays <= stays).sort((a, b) => b.stays - a.stays)[0] ?? null : null;

const percentOf = (nights: number, percent: number) => Math.round((nights * percent) / 100);

/**
 * The one thing that saves the guest most. Discounts never add up, and only come off the nights, not cleaning or the service fee.
 * When two save the same, loyalty goes first so a one-off is kept for later, then whichever ends soonest.
 */
export function bestDiscount(nights: number, stays: number, loyalty: Loyalty, open: OpenDiscount[]): MoneyOff | null {
  const tier = tierFor(stays, loyalty);
  const choices: MoneyOff[] = [
    ...(tier ? [{ amount: percentOf(nights, tier.percent), label: `${tier.name} guest, ${tier.percent}% off`, id: null }] : []),
    ...[...open].sort((a, b) => (a.expiresOn ?? "9999").localeCompare(b.expiresOn ?? "9999"))
      .map(({ id, kind, value, label }) => ({ amount: kind === "percent" ? percentOf(nights, value) : Math.min(value, nights), label, id })),
  ];
  // Sorting keeps the order of equals.
  const [best] = choices.sort((a, b) => b.amount - a.amount);
  return best && best.amount > 0 ? best : null;
}
