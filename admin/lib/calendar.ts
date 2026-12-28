import type { BlockReason, CalendarEntry, CalendarStay, DateRange, Room } from "../../api/src/types.ts";
import { addDays, dates, daysBetween, fullDate, longMonth, shortDate } from "./format.ts";

export const VIEWS = ["day", "week", "month"] as const;
export type View = (typeof VIEWS)[number];
export const viewOf = (value: string): View => VIEWS.find((v) => v === value) ?? "week";

const monthStart = (date: string) => `${date.slice(0, 7)}-01`;
const nextMonth = (date: string) => monthStart(addDays(monthStart(date), 31));

export function periodOf(view: View, date: string): { from: string; days: number } {
  if (view === "day") return { from: date, days: 1 };
  if (view === "week") return { from: date, days: 7 };
  return { from: monthStart(date), days: Number(addDays(nextMonth(date), -1).slice(8)) };
}

export function step(view: View, date: string, by: 1 | -1) {
  if (view !== "month") return addDays(date, by * (view === "week" ? 7 : 1));
  return by > 0 ? nextMonth(date) : monthStart(addDays(monthStart(date), -1));
}

export const periodTitle = (view: View, from: string) =>
  view === "day" ? fullDate(from) : view === "week" ? dates({ checkIn: from, checkOut: addDays(from, 6) }) : longMonth(from.slice(0, 7));

/** What can be picked on its own: the whole home, then each room. */
export interface Lane { room: Room | null; entries: CalendarEntry[] }
export const lanes = (stay: Pick<CalendarStay, "rooms" | "entries">): Lane[] =>
  [{ room: null, entries: stay.entries }, ...stay.rooms.map((room) => ({ room, entries: laneEntries(stay, room) }))];
const laneEntries = (stay: Pick<CalendarStay, "entries">, room: Room | null) =>
  room ? stay.entries.filter((e) => !e.rooms || e.rooms.some((r) => r.id === room.id)) : stay.entries;

/** What the home's own row shows: whoever has all of it, and stays in rooms that have since been removed. */
export const homeEntries = (stay: Pick<CalendarStay, "rooms" | "entries">) =>
  stay.entries.filter((e) => !e.rooms || e.rooms.some((r) => !stay.rooms.some((now) => now.id === r.id)));

/** A new first date. The leaving day moves only when it has to, and by the same length. Half-typed years come before the earliest date, and change nothing else. */
export function moveFirst(range: DateRange & { nights: number }, checkIn: string, earliest: string) {
  if (!checkIn || checkIn < earliest) return { ...range, checkIn };
  if (checkIn >= range.checkOut) return { checkIn, checkOut: addDays(checkIn, range.nights), nights: range.nights };
  return { checkIn, checkOut: range.checkOut, nights: daysBetween(checkIn, range.checkOut) };
}

export const isFree = (entries: DateRange[], night: string, today: string) => night >= today && !entries.some((e) => e.checkIn <= night && night < e.checkOut);

/** The nights between two picked ones, whichever came first. Null when one of them is taken or past. */
export function pick(stay: Pick<CalendarStay, "entries">, room: Room | null, a: string, b: string, today: string): DateRange | null {
  const [checkIn, last] = a < b ? [a, b] : [b, a];
  const checkOut = addDays(last, 1);
  const taken = laneEntries(stay, room).some((e) => e.checkIn < checkOut && e.checkOut > checkIn);
  return taken || checkIn < today ? null : { checkIn, checkOut };
}

export const REASONS: Record<BlockReason, string> = { repairs: "Repairs", own_use: "Own use", booked_elsewhere: "Booked elsewhere", other: "Other" };

/** When a hold ends, from the API's Indian date and time. Midnight closes the day before. */
export const endText = (until: string) =>
  until.endsWith("T00:00") ? `end of ${shortDate(addDays(until.slice(0, 10), -1))}` : `${until.slice(11)}, ${shortDate(until.slice(0, 10))}`;
/** A moment as India's date and time, the way the API writes it. */
export const indiaTime = (at: Date) => new Date(at.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16);

/** Who or what has the nights. */
export const entryTitle = (e: Pick<CalendarEntry, "kind" | "guest" | "reason">) => (e.kind === "block" ? (e.reason ? REASONS[e.reason] : "Blocked") : e.guest ?? "No name");
export const roomNames = (rooms: Room[] | null) => rooms?.map((r) => r.name).join(", ") ?? "Whole home";
/** Which panel opens it: guests' bookings can only be looked at. */
export const opensWith = (e: Pick<CalendarEntry, "kind" | "reference">) => (e.kind === "guest" ? { booking: e.reference, entry: "" } : { entry: e.reference, booking: "" });

/** Why an entry can't be changed. */
export const lockedNote = ({ kind, state }: Pick<CalendarEntry, "kind" | "state">) =>
  kind === "hold" ? "This hold has ended, so it can only be read."
    : state !== "cancelled" ? "These dates are over, so they can only be read."
    : kind === "block" ? "These dates were released, so they can only be read." : "This booking was cancelled, so it can only be read.";

/** A date from the address, or nothing when it isn't a real one the calendar can show. */
export function dateOf(value: string) {
  const at = /^20\d\d-\d\d-\d\d$/.test(value) ? Date.parse(value) : NaN;
  return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === value ? value : "";
}

/** Whether a date box holds something worth sending. While a year is being typed it holds years like 0002. */
export const dateReady = (text: string, canClear = false) => (text ? dateOf(text) !== "" : canClear);
