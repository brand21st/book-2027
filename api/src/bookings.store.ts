import { randomBytes } from "node:crypto";
import { nightsBetween } from "./dates.js";
import { isDeadlock, isOverlap, type Db } from "./db.js";
import { takesNights } from "./nights.js";
import type { Booking, DateRange, MyBooking, Photo, Quote, User } from "./types.js";

type MineRow = DateRange & Pick<MyBooking, "reference" | "guests" | "total" | "discount"> & Omit<MyBooking["listing"], "cover"> & { cancelled: boolean; cover: Photo };

export const newReference = () => `OT-${randomBytes(4).toString("hex").toUpperCase()}`;

export class BookingsStore {
  constructor(private readonly db: Db) {}

  /** Null when some of the nights are taken. The database decides that, so two guests can't both win. */
  async book({ stayId, slug, guests, user, quote, discountId }: { stayId: string; slug: string; guests: number; user: User; quote: Quote; discountId: string | null }): Promise<Booking | null> {
    const reference = newReference();
    // Locking the stay makes bookings for it queue up. Without that, two at once can each wait for the other.
    const insert = () => this.db.query(`
      INSERT INTO app.bookings (reference, stay_id, profile_id, check_in, check_out, guests, status, nightly, subtotal, cleaning, service, total, discount, discount_label, discount_id)
      SELECT $1, id, $3::uuid, $4::date, $5::date, $6::integer, 'confirmed', $7::integer, $8::integer, $9::integer, $10::integer, $11::integer, $12::integer, $13, $14::uuid
      FROM app.stays WHERE id = $2 FOR NO KEY UPDATE`,
    [reference, stayId, user.id, quote.checkIn, quote.checkOut, guests, quote.nightly, quote.subtotal, quote.cleaning, quote.service, quote.total,
      quote.discount?.amount ?? 0, quote.discount?.label ?? null, discountId]);
    try {
      await insert().catch((error) => { if (isDeadlock(error)) return insert(); throw error; });
    } catch (error) {
      if (isOverlap(error)) return null;
      throw error;
    }
    return { ...quote, reference, listing: slug, guests, name: user.name };
  }

  booked(stayId: string, from: string) {
    return this.db.query<DateRange>(`
      SELECT check_in::text AS "checkIn", check_out::text AS "checkOut" FROM app.bookings b
      WHERE stay_id = $1 AND ${takesNights("b")} AND check_out > $2::date ORDER BY check_in`, [stayId, from]);
  }

  async busyStays(checkIn: string, checkOut: string) {
    const rows = await this.db.query<{ slug: string }>(`
      SELECT DISTINCT s.slug FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id
      WHERE ${takesNights("b")} AND b.check_in < $2::date AND b.check_out > $1::date`, [checkIn, checkOut]);
    return new Set(rows.map((r) => r.slug));
  }

  /** Every taken night range that touches the period, for all stays. */
  taken(from: string, to: string) {
    return this.db.query<DateRange & { slug: string }>(`
      SELECT s.slug, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut" FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id
      WHERE ${takesNights("b")} AND b.check_in < $2::date AND b.check_out > $1::date`, [from, to]);
  }

  /** Marks holds that have ended, and says how many. One stay at a time, waiting for its turn like any other change. */
  async expireHolds() {
    const finished = "status = 'held' AND held_until <= clock_timestamp()";
    const stays = await this.db.query<{ id: string }>(`SELECT DISTINCT stay_id AS id FROM app.bookings WHERE ${finished}`);
    let count = 0;
    for (const { id } of stays) {
      count += await this.db.tx(async (t) => {
        await t.query("SELECT 1 FROM app.stays WHERE id = $1 FOR NO KEY UPDATE", [id]);
        return (await t.query(`UPDATE app.bookings SET status = 'expired' WHERE stay_id = $1 AND ${finished} RETURNING id`, [id])).length;
      });
    }
    return count;
  }

  /** A guest's own bookings, including ones at stays that have since been hidden. */
  async of(userId: string, today: string): Promise<MyBooking[]> {
    const rows = await this.db.query<MineRow>(`
      SELECT b.reference, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests, b.total, b.discount, b.status = 'cancelled' AS cancelled,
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
    return this.db.tx(async (t) => {
      // Like every change to a stay's nights, this waits for its turn.
      await t.query("SELECT 1 FROM app.stays WHERE id = (SELECT stay_id FROM app.bookings WHERE reference = $1) FOR NO KEY UPDATE", [reference]);
      const rows = await t.query(`
        UPDATE app.bookings SET status = 'cancelled', cancelled_at = now()
        WHERE reference = $1 AND profile_id = $2 AND status = 'confirmed' AND check_in > $3::date RETURNING id`, [reference, userId, today]);
      return rows.length === 1;
    });
  }
}
