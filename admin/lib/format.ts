import type { AdminBooking, Land } from "../../api/src/types.ts";

export const rupees = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/** Short amounts for a chart's scale: ₹50K, ₹2.5L, ₹1Cr. */
export function shortRupees(n: number, decimals = 2) {
  const [size, unit] = n >= 1e7 ? [1e7, "Cr"] : n >= 1e5 ? [1e5, "L"] : n >= 1e3 ? [1e3, "K"] : [1, ""];
  return `₹${Number((n / size).toFixed(decimals))}${unit}`;
}

/** A round top for a chart's scale, in four equal steps. */
export function scaleTop(largest: number) {
  const step = Math.max(largest, 1000) / 4;
  const power = 10 ** Math.floor(Math.log10(step));
  return [1, 2, 2.5, 5, 10].find((m) => m * power >= step)! * power * 4;
}

const date = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(iso)).replace(/Sept\b/, "Sep");
export const shortMonth = (month: string) => date(`${month}-01`, { month: "short" });
export const longMonth = (month: string) => date(`${month}-01`, { month: "long", year: "numeric" });
export const weekday = (iso: string) => date(iso, { weekday: "short", day: "numeric", month: "short" });
export const fullDate = (iso: string) => date(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const dayMonthYear = (iso: string) => date(iso, { day: "numeric", month: "short", year: "numeric" });
/** From the API's Indian date and time, 2026-12-28T14:05. */
export const timestamp = (at: string) => `${date(at.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}, ${at.slice(11)}`;
const thisYear = () => new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric" }).format(new Date());

/** "19 to 22 Jan", with the year when it isn't this one. */
export function dates({ checkIn, checkOut }: Pick<AdminBooking, "checkIn" | "checkOut">) {
  const sameMonth = checkIn.slice(0, 7) === checkOut.slice(0, 7);
  return `${date(checkIn, sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" })} to ${date(checkOut, { day: "numeric", month: "short", ...(checkOut.slice(0, 4) !== thisYear() && { year: "numeric" }) })}`;
}
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);
export const dayName = (iso: string) => date(iso, { weekday: "short" });
/** Friday and Saturday, the nights people book most. */
export const isWeekendNight = (iso: string) => [5, 6].includes(new Date(iso).getUTCDay());
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** "Meera Nair" as "Meera N.", the way a guest book would. */
export function shortName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest.at(-1)![0]}.` : first!;
}
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const landNames: Record<Land, string> = { coast: "Coast", hills: "Hills", desert: "Desert", backwater: "Backwaters", forest: "Forest", city: "Old city" };
export const shortDate = (iso: string) => date(iso, { day: "numeric", month: "short" });
