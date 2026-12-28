import type { ListingCard } from "../../api/src/types.ts";

/** The stay's page with the card's dates, and the searched guests, already filled in. */
export function cardHref({ slug, offer }: Pick<ListingCard, "slug" | "offer">, guests?: string) {
  const query = new URLSearchParams();
  if (offer.checkIn && offer.checkOut) { query.set("checkIn", offer.checkIn); query.set("checkOut", offer.checkOut); }
  if (guests) query.set("guests", guests);
  return `/stays/${slug}${query.size ? `?${query}` : ""}`;
}
