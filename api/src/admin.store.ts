import { addDays, nightsBetween } from "./dates.js";
import type { Db } from "./db.js";
import { BOOKING_STATES, type AdminBooking, type AdminBookingDetail, type AdminBookingPage, type BookingState, type Calendar, type CalendarEntry, type CalendarStay, type Dashboard, type DashboardStats, type Land, type LandNights, type MonthValue } from "./types.js";

// Every query built from these takes today's date as $1.
const STATE = `CASE WHEN b.status <> 'confirmed' THEN b.status WHEN b.check_in > $1::date THEN 'upcoming' WHEN b.check_out > $1::date THEN 'staying' ELSE 'past' END`;
const COLUMNS = `b.reference, ${STATE} AS state, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests, b.total, p.name AS guest,
  s.slug, s.name AS stay, s.place, jsonb_build_object('from', s.arrival_from, 'time', s.arrival_time) AS arrival,
  (SELECT jsonb_build_object('src', f.src, 'alt', f.alt, 'caption', f.caption) FROM app.stay_photos f WHERE f.stay_id = s.id ORDER BY f.position LIMIT 1) AS cover`;
const TABLES = "app.bookings b JOIN app.stays s ON s.id = b.stay_id LEFT JOIN app.profiles p ON p.id = b.profile_id";
// Blocked dates belong to the calendar, and an expired hold never became a booking.
const LISTED = "b.status IN ('held', 'confirmed', 'cancelled')";

const CALENDAR_DAYS = 28;

export interface BookingFilter { q?: string; state?: BookingState; from?: string; to?: string; page?: number; size?: number }

/** Reads for the owner's panel. "Booked" always means confirmed. */
export class AdminStore {
  constructor(private readonly db: Db) {}

  async dashboard(today: string, days: number): Promise<Dashboard> {
    const monthStart = `${today.slice(0, 7)}-01`;
    const nextMonth = `${addDays(monthStart, 31).slice(0, 7)}-01`;
    const [lands, month, [stats], staying, months, latest, [next]] = await Promise.all([
      this.lands(today, addDays(today, days)),
      this.lands(monthStart, nextMonth),
      this.stats(today),
      this.db.query<Dashboard["staying"][number]>(`
        SELECT b.reference, p.name AS guest, s.name AS stay, b.guests FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id LEFT JOIN app.profiles p ON p.id = b.profile_id
        WHERE b.status = 'confirmed' AND b.check_in <= $1::date AND b.check_out > $1::date ORDER BY b.check_out, s.name`, [today]),
      this.months(monthStart),
      this.db.query<AdminBooking>(`SELECT ${COLUMNS} FROM ${TABLES} WHERE ${LISTED} ORDER BY b.created_at DESC, b.reference LIMIT 6`, [today]),
      this.db.query<AdminBooking>(`SELECT ${COLUMNS} FROM ${TABLES} WHERE b.status = 'confirmed' AND b.check_in >= $1::date ORDER BY b.check_in, b.created_at LIMIT 1`, [today]),
    ]);
    const nights = month.reduce((n, l) => n + l.nights, 0);
    return {
      today, days, lands, staying, months, latest,
      stats: { ...stats!, monthPercent: nights ? Math.round((month.reduce((n, l) => n + l.booked, 0) / nights) * 100) : 0 },
      next: next ?? null,
    };
  }

  /**
   * q matches the guest, stay, town or reference. from and to keep bookings with a night between them.
   * Guests still to come are listed soonest first, past ones latest first, and everything together by when it was booked.
   */
  async bookings(today: string, { q = "", state, from, to, page = 1, size = 20 }: BookingFilter): Promise<AdminBookingPage> {
    const like = q.trim() ? `%${q.trim().replace(/[\\%_]/g, "\\$&")}%` : null;
    const matching = `${LISTED} AND ($2::text IS NULL OR concat_ws(' ', p.name, s.name, s.place, b.reference) ILIKE $2)
      AND ($3::date IS NULL OR b.check_out > $3::date) AND ($4::date IS NULL OR b.check_in <= $4::date)`;
    const params = [today, like, from ?? null, to ?? null];
    const rows = await this.db.query<{ state: BookingState; n: number }>(`SELECT ${STATE} AS state, count(*)::int AS n FROM ${TABLES} WHERE ${matching} GROUP BY 1`, params);
    const found = new Map(rows.map((r) => [r.state, r.n]));
    const counts = Object.fromEntries(BOOKING_STATES.map((s) => [s, found.get(s) ?? 0])) as AdminBookingPage["counts"];
    const total = state ? counts[state] : Object.values(counts).reduce((a, b) => a + b, 0);
    const pages = Math.max(1, Math.ceil(total / size));
    const shown = Math.min(page, pages);
    const order = state === "upcoming" || state === "staying" ? "b.check_in" : state === "past" ? "b.check_out DESC" : "b.created_at DESC";
    const bookings = await this.db.query<AdminBooking>(`
      SELECT ${COLUMNS} FROM ${TABLES} WHERE ${matching} AND ($5::text IS NULL OR ${STATE} = $5)
      ORDER BY ${order}, b.reference LIMIT $6 OFFSET $7`, [...params, state ?? null, size, (shown - 1) * size]);
    return { bookings, total, page: shown, pages, counts };
  }

  async booking(today: string, reference: string): Promise<AdminBookingDetail | null> {
    const when = (column: string) => `to_char(${column} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24:MI')`;
    const [booking] = await this.db.query<AdminBookingDetail>(`
      SELECT ${COLUMNS}, p.email, p.phone, ${when("b.created_at")} AS "bookedAt", ${when("b.cancelled_at")} AS "cancelledAt",
        b.nightly, b.subtotal, b.cleaning, b.service, b.is_demo AS "isDemo", s.status = 'live' AS live,
        (SELECT count(*)::int FROM app.bookings o WHERE o.profile_id = b.profile_id AND o.id <> b.id AND o.status IN ('held', 'confirmed', 'cancelled')) AS "otherBookings"
      FROM ${TABLES} WHERE ${LISTED} AND b.reference = $2`, [today, reference]);
    return booking ?? null;
  }

  /** Four weeks of every published stay. A guest leaving on the first morning is listed, though they take none of its nights. */
  async calendar(today: string, from: string, land?: Land): Promise<Calendar> {
    const end = addDays(from, CALENDAR_DAYS);
    const stays = await this.db.query<Omit<CalendarStay, "free">>(`
      SELECT s.slug, s.name, s.place, s.status = 'hidden' AS hidden, coalesce(e.entries, '[]') AS entries
      FROM app.stays s
      LEFT JOIN (
        SELECT b.stay_id, jsonb_agg(jsonb_build_object('reference', b.reference, 'state', ${STATE}, 'guest', p.name, 'checkIn', b.check_in::text, 'checkOut', b.check_out::text) ORDER BY b.check_in) AS entries
        FROM app.bookings b LEFT JOIN app.profiles p ON p.id = b.profile_id
        WHERE b.status IN ('held', 'confirmed', 'blocked') AND b.check_in < $3::date AND b.check_out >= $2::date GROUP BY b.stay_id
      ) e ON e.stay_id = s.id
      WHERE s.status <> 'draft' AND ($4::text IS NULL OR s.land = $4) ORDER BY s.position, s.name`, [today, from, end, land ?? null]);

    const freeByNight = Array<number>(CALENDAR_DAYS).fill(stays.filter((s) => !s.hidden).length);
    const counted = stays.map((stay) => {
      let free = CALENDAR_DAYS;
      for (const entry of stay.entries as CalendarEntry[]) {
        const last = Math.min(CALENDAR_DAYS, nightsBetween(from, entry.checkOut));
        for (let night = Math.max(0, nightsBetween(from, entry.checkIn)); night < last; night++) {
          free--;
          if (!stay.hidden) freeByNight[night]!--;
        }
      }
      return { ...stay, free };
    });
    return { today, from, days: CALENDAR_DAYS, stays: counted, freeByNight };
  }

  /** Booked nights and nights for sale at live stays, from one day up to but not including another. */
  private lands(from: string, to: string) {
    return this.db.query<LandNights>(`
      SELECT s.land, (count(*) * ($2::date - $1::date))::int AS nights, coalesce(sum(b.booked), 0)::int AS booked
      FROM app.stays s
      LEFT JOIN (
        SELECT stay_id, sum(least(check_out, $2::date) - greatest(check_in, $1::date)) AS booked
        FROM app.bookings WHERE status = 'confirmed' AND check_in < $2::date AND check_out > $1::date GROUP BY stay_id
      ) b ON b.stay_id = s.id
      WHERE s.status = 'live' GROUP BY s.land
      ORDER BY array_position(ARRAY['coast', 'hills', 'desert', 'backwater', 'forest', 'city'], s.land)`, [from, to]);
  }

  private stats(today: string) {
    return this.db.query<Omit<DashboardStats, "monthPercent">>(`
      SELECT (count(*) FILTER (WHERE check_in = $1::date))::int AS arriving,
        (count(*) FILTER (WHERE check_out = $1::date))::int AS leaving,
        coalesce(sum(guests) FILTER (WHERE check_in <= $1::date AND check_out > $1::date), 0)::int AS staying,
        (SELECT round(avg(stars), 1)::float8 FROM app.reviews WHERE visible) AS rating,
        (SELECT count(*)::int FROM app.reviews WHERE visible) AS reviews
      FROM app.bookings WHERE status = 'confirmed'`, [today]);
  }

  /** Three months back to three ahead, by the month guests arrive. */
  private months(monthStart: string) {
    return this.db.query<MonthValue>(`
      SELECT to_char(m, 'YYYY-MM') AS month, coalesce(sum(b.total), 0)::int AS value, count(b.id)::int AS bookings
      FROM generate_series($1::date::timestamp - interval '3 months', $1::date::timestamp + interval '3 months', interval '1 month') AS m
      LEFT JOIN app.bookings b ON b.status = 'confirmed' AND b.check_in >= m::date AND b.check_in < (m + interval '1 month')::date
      GROUP BY m ORDER BY m`, [monthStart]);
  }
}
