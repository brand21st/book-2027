import type { Land } from "../../api/src/types.ts";

export const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthTitle = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
export const shortDate = (iso: string) => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]!.slice(0, 3)}`;
/** "8 to 10 Jan", or "30 Jan to 1 Feb" when the month changes. */
export const dateRange = (from: string, to: string, long = false) => {
  const month = (iso: string) => { const name = MONTHS[Number(iso.slice(5, 7)) - 1]!; return long ? name : name.slice(0, 3); };
  const day = (iso: string) => Number(iso.slice(8));
  return from.slice(0, 7) === to.slice(0, 7) ? `${day(from)} to ${day(to)} ${month(to)}` : `${day(from)} ${month(from)} to ${day(to)} ${month(to)}`;
};
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const landNames: Record<Land, string> = {
  coast: "Coast", hills: "Hills", desert: "Desert", backwater: "Backwaters", forest: "Forest", city: "Old city",
};

export const nightsBetween = (from: string | null, to: string | null) => {
  const n = from && to ? Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) : 0;
  return n > 0 ? n : 0;
};
export const isLoved = (stay: { rating: number | null; reviewCount: number }) => stay.rating !== null && stay.rating >= 4.8 && stay.reviewCount > 1;
export const ratingText = (rating: number | null) => rating === null ? "New" : rating.toFixed(1);
