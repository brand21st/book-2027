import { randomBytes } from "node:crypto";
import { nightsBetween } from "./dates.js";
import { isOverlap, type Db } from "./db.js";
import type { Booking, DateRange, MyBooking, Photo, Quote, User } from "./types.js";

type MineRow = DateRange & Pick<MyBooking, "reference" | "guests" | "total"> & Omit<MyBooking["listing"], "cover"> & { cancelled: boolean; cover: Photo };

const TAKEN = "status IN ('held', 'confirmed', 'blocked')";

export class BookingsStore {
  constructor(private readonly db: Db) {}

  /** Null when some of the nights are taken. The database decides that, so two guests can't both win. */
  async book({ stayId, slug, guests, user, quote }: { stayId: string; slug: string; guests: number; user: User; quote: Quote }): Promise<Booking | null> {
    const reference = `OT-${randomBytes(4).toString("hex").toUpperCase()}`;
    try {
      await this.db.query(`
        INSERT INTO app.bookings (reference, stay_id, profile_id, check_in, check_out, guests, status, nightly, subtotal, cleaning, service, total)
        VALUES ($1, $2, $3, $4, $5, $6, 'confirmed', $7, $8, $9, $10, $11)`,
      [reference, stayId, user.id, quote.checkIn, quote.checkOut, guests, quote.nightly, quote.subtotal, quote.cleaning, quote.service, quote.total]);
    } catch (error) {
      if (isOverlap(error)) return null;
      throw error;
    }
    return { ...quote, reference, listing: slug, guests, name: user.name };
  }

  booked(stayId: string, from: string) {
    return this.db.query<DateRange>(`
      SELECT check_in::text AS "checkIn", check_out::text AS "checkOut" FROM app.bookings
      WHERE stay_id = $1 AND ${TAKEN} AND check_out > $2::date ORDER BY check_in`, [stayId, from]);
  }

  async busyStays(checkIn: string, checkOut: string) {
    const rows = await this.db.query<{ slug: string }>(`
      SELECT DISTINCT s.slug FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id
      WHERE b.${TAKEN} AND b.check_in < $2::date AND b.check_out > $1::date`, [checkIn, checkOut]);
    return new Set(rows.map((r) => r.slug));
  }

  /** A guest's own bookings, including ones at stays that have since been hidden. */
  async of(userId: string, today: string): Promise<MyBooking[]> {
    const rows = await this.db.query<MineRow>(`
      SELECT b.reference, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests, b.total, b.status = 'cancelled' AS cancelled,
        s.slug, s.name, s.place, s.state, s.land, s.kind,
        (SELECT jsonb_build_object('src', p.src, 'alt', p.alt, 'caption', p.caption) FROM app.stay_photos p WHERE p.stay_id = s.id ORDER BY p.position LIMIT 1) AS cover
      FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id
      WHERE b.profile_id = $1 AND b.status IN ('confirmed', 'cancelled') ORDER BY b.check_in, b.created_at`, [userId]);
    return rows.map(({ cancelled, slug, name, place, state, land, kind, cover, ...b }) => ({
      ...b,
      listing: { slug, name, place, state, land, kind, cover },
      nights: nightsBetween(b.checkIn, b.checkOut),
      status: cancelled ? "cancelled" : b.checkIn > today ? "upcoming" : b.checkOut > today ? "current" : "past",
    }));
  }

  /** Only the guest who booked can cancel, and only before the first day. */
  async cancel(reference: string, userId: string, today: string) {
    const rows = await this.db.query(`
      UPDATE app.bookings SET status = 'cancelled', cancelled_at = now()
      WHERE reference = $1 AND profile_id = $2 AND status = 'confirmed' AND check_in > $3::date RETURNING id`, [reference, userId, today]);
    return rows.length === 1;
  }
}
