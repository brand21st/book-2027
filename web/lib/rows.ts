import type { LandingRow, ListingCard } from "../../api/src/types.ts";
import { isLoved } from "./format";

/** The stays a landing row shows, and the search its heading opens. Hand-picked rows have no matching search. */
export function fillRow(row: LandingRow, stays: ListingCard[]): { href?: string; stays: ListingCard[] } {
  if (row.kind === "picked") {
    const bySlug = new Map(stays.map((s) => [s.slug, s]));
    return { href: undefined, stays: row.slugs.flatMap((slug) => bySlug.get(slug) ?? []) };
  }
  const { land, state, maxPrice, minGuests, loved, limit } = row.filter;
  const query = new URLSearchParams();
  if (land) query.set("land", land);
  if (state) query.set("place", state);
  if (minGuests) query.set("guests", String(minGuests));
  // The search can't filter by price or rating, so those rows open with the nearest order instead.
  if (maxPrice) query.set("sort", "price-low");
  else if (loved || query.size === 0) query.set("sort", loved ? "rating" : "featured");
  return {
    href: `/?${query}`,
    stays: stays.filter((s) => (!land || s.land === land) && (!state || s.state === state) && (!maxPrice || s.price <= maxPrice)
      && (!minGuests || s.guests >= minGuests) && (!loved || isLoved(s))).slice(0, limit),
  };
}
