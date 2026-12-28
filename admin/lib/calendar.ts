import type { BlockReason, CalendarEntry, CalendarStay, DateRange, Room } from "../../api/src/types.ts";
import { addDays, dates, fullDate, longMonth, shortDate } from "./format.ts";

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

/** A date from the address, or nothing when it isn't a real one the calendar can show. */
export function dateOf(value: string) {
  const at = /^20\d\d-\d\d-\d\d$/.test(value) ? Date.parse(value) : NaN;
  return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === value ? value : "";
}
