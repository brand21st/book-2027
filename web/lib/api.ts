import { cookies } from "next/headers";
import { cache } from "react";
import type { ListingDetail, ListingsResponse, MyBooking, PhoneState, PlacesResponse, SiteContent, User } from "../../api/src/types.ts";

const base = process.env.API_URL ?? "http://127.0.0.1:4100";

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

async function get<T>(path: string, headers?: HeadersInit): Promise<Result<T>> {
  try {
    const res = await fetch(`${base}/api${path}`, { cache: "no-store", headers });
    const body = await res.json();
    return res.ok ? { ok: true, data: body } : { ok: false, status: res.status, error: body.error };
  } catch {
    return { ok: false, status: 503, error: "We can't reach the booking service right now. Please try again in a minute." };
  }
}

export const getListings = (query: URLSearchParams) => get<ListingsResponse>(`/listings?${query}`);
export const getPlaces = () => get<PlacesResponse>("/places");
/** The owner's rows, tabs and wording. Null when the API can't be reached. */
export const getSite = cache(async (): Promise<SiteContent | null> => {
  const result = await get<SiteContent>("/site");
  return result.ok ? result.data : null;
});
export const getListing = (slug: string, trip = "") => get<ListingDetail>(`/listings/${encodeURIComponent(slug)}?${trip}`);

/** Same as get, but passes the guest's cookies along so the API knows who is asking. */
const getAsGuest = async <T>(path: string) => get<T>(path, { cookie: (await cookies()).toString() });

export const getUser = cache(async (): Promise<User | null> => {
  if (!(await cookies()).has("otla_session")) return null;
  const result = await getAsGuest<User>("/account");
  return result.ok ? result.data : null;
});
export const getMyPhone = () => getAsGuest<PhoneState>("/account/phone");
export const getMyBookings = () => getAsGuest<{ bookings: MyBooking[] }>("/bookings");
