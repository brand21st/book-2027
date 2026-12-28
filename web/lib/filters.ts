import type { ListingCard } from "../../api/src/types.ts";
import { isLoved } from "./format";

/** A stay with no reviews yet has no rating, and can't be loved until it does. */
export const loved = (s: ListingCard) => s.rating !== null && isLoved({ rating: s.rating, reviewCount: s.reviewCount });

const has = (pattern: RegExp) => (s: ListingCard) => (s.amenities ?? []).some((a) => pattern.test(a));
const isRoom = (s: ListingCard) => /room in a home/i.test(s.kind);
const isUnusual = (s: ListingCard) => /houseboat|treehouse|tent|mud house|hut/i.test(s.kind);

export interface Option { id: string; label: string; test: (stay: ListingCard) => boolean }

/** A stay has to match every one of these that is ticked. */
export const extras: Option[] = [
  { id: "loved", label: "Loved by guests", test: loved },
  { id: "wifi", label: "Wi-Fi", test: has(/^wi-fi/i) },
  { id: "cool", label: "Air conditioning", test: has(/air.condition|\bAC\b/i) },
  { id: "kitchen", label: "Kitchen", test: has(/kitchen|two-ring stove/i) },
  { id: "meals", label: "Meals", test: has(/breakfast|meals|dinner/i) },
  { id: "parking", label: "Parking", test: has(/^parking/i) },
  { id: "outdoors", label: "Terrace, garden or deck", test: has(/terrace|balcony|garden$|deck|porch|courtyard|roof/i) },
];

/** A stay has to match at least one of these, if any are ticked. */
export const types: Option[] = [
  { id: "whole", label: "A place to yourself", test: (s) => !isRoom(s) && !isUnusual(s) },
  { id: "room", label: "Room in a home", test: isRoom },
  { id: "unusual", label: "Boats, huts and treehouses", test: isUnusual },
];

export const sorts = { featured: "Our order", "price-low": "Price, low to high", "price-high": "Price, high to low", rating: "Guest rating" };
export type Sort = keyof typeof sorts;

export interface Filters { has: string[]; type: string[]; town: string; min: number | null; max: number | null; sort: Sort }
export type FilterGroup = "has" | "type" | "town" | "price";

export function readFilters(raw: Record<string, string | string[] | undefined>): Filters {
  const text = (key: string) => (typeof raw[key] === "string" ? raw[key] : "");
  const ids = (key: string, options: Option[]) => options.map((o) => o.id).filter((id) => text(key).split(",").includes(id));
  const money = (key: string) => (/^\d{1,7}$/.test(text(key)) ? Number(text(key)) : null);
  const sort = text("sort");
  return { has: ids("has", extras), type: ids("type", types), town: text("town"), min: money("min"), max: money("max"), sort: Object.hasOwn(sorts, sort) ? (sort as Sort) : "featured" };
}

/** The address for a search plus its filters, so a filtered page can be shared or reloaded. */
export function filterUrl(search: string, f: Filters) {
  const q = new URLSearchParams(search);
  if (f.has.length) q.set("has", f.has.join(","));
  if (f.type.length) q.set("type", f.type.join(","));
  if (f.town) q.set("town", f.town);
  if (f.min !== null) q.set("min", String(f.min));
  if (f.max !== null) q.set("max", String(f.max));
  // Without any search the address would be the landing page, so the order is always named there.
  if (f.sort !== "featured" || !search) q.set("sort", f.sort);
  return `/?${q}`;
}

/** `skip` leaves one group out, which is how each option gets its count. */
export const matching = (stays: ListingCard[], f: Filters, skip?: FilterGroup) => stays.filter((s) =>
  (skip === "has" || f.has.every((id) => extras.find((o) => o.id === id)!.test(s)))
  && (skip === "type" || !f.type.length || f.type.some((id) => types.find((o) => o.id === id)!.test(s)))
  && (skip === "town" || !f.town || s.place === f.town)
  && (skip === "price" || ((f.min === null || s.price >= f.min) && (f.max === null || s.price <= f.max))));

export function sorted(stays: ListingCard[], sort: Sort) {
  if (sort === "price-low") return stays.toSorted((a, b) => a.offer.total - b.offer.total);
  if (sort === "price-high") return stays.toSorted((a, b) => b.offer.total - a.offer.total);
  if (sort === "rating") return stays.toSorted((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return stays;
}
