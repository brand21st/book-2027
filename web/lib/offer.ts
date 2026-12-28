import type { ListingCard } from "../../api/src/types.ts";
import { dateRange, isLoved } from "./format";

/** The stay's page with the card's dates, and the searched guests, already filled in. */
export function cardHref({ slug, offer }: Pick<ListingCard, "slug" | "offer">, guests?: string) {
  const query = new URLSearchParams();
  if (offer.checkIn && offer.checkOut) { query.set("checkIn", offer.checkIn); query.set("checkOut", offer.checkOut); }
  if (guests) query.set("guests", guests);
  return `/stays/${slug}${query.size ? `?${query}` : ""}`;
}

/** Up to 12 stays free on the nearest dates on offer. Nothing below four: a row that short looks broken. */
export function weekendRow(stays: ListingCard[]): { title: string; href: string; stays: ListingCard[] } | null {
  const first = stays.map((s) => s.offer.checkIn).filter((d) => d !== null).sort()[0];
  const free = stays.filter((s) => first && s.offer.checkIn === first);
  const to = free[0]?.offer.checkOut;
  if (!first || !to || free.length < 4) return null;
  return { title: `Homes free ${dateRange(first, to, true)}`, href: `/?${new URLSearchParams({ checkIn: first, checkOut: to })}`, stays: free.slice(0, 12) };
}

/** The stay whose price the landing page adds up. */
export function exampleStay(stays: ListingCard[]): ListingCard | undefined {
  const dated = stays.filter((s) => s.offer.checkIn);
  return dated.find(isLoved) ?? dated[0] ?? stays[0];
}
