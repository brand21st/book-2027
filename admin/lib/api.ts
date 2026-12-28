import "server-only";
import { address, type Query } from "@/lib/query";
import type { AdminBookingDetail, AdminBookingPage, AdminGuestDetail, AdminGuestPage, Calendar, Dashboard, Day, EntryDetail } from "../../api/src/types.ts";

const base = process.env.API_URL ?? "http://127.0.0.1:4100";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function get<T>(path: string, query: Query = {}): Promise<Result<T>> {
  try {
    const res = await fetch(address(`${base}/api/admin/${path}`, query), { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const body = await res.json();
    return res.ok ? { ok: true, data: body } : { ok: false, error: body.error };
  } catch {
    return { ok: false, error: "The booking API isn't answering. Start it with npm run dev, then try again." };
  }
}

export const getDashboard = (days: number) => get<Dashboard>("dashboard", { days: String(days) });
export const getCalendar = (query: Query) => get<Calendar>("calendar", query);
export const getBookings = (query: Query) => get<AdminBookingPage>("bookings", query);
export const getBooking = (reference: string) => get<AdminBookingDetail>(`bookings/${encodeURIComponent(reference)}`);
export const getGuests = (query: Query) => get<AdminGuestPage>("guests", query);
export const getGuest = (key: string) => get<AdminGuestDetail>(`guests/${encodeURIComponent(key)}`);
export const getDay = (query: Query) => get<Day>("day", query);
export const getEntry = (reference: string) => get<EntryDetail>(`entries/${encodeURIComponent(reference)}`);
