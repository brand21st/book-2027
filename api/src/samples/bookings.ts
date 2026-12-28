import { addDays } from "../dates.js";
import type { Db } from "../db.js";
import { DEFAULT_SITE } from "../site.store.js";

const GUESTS = [
  "Meera Nair", "Arjun Rao", "Kavya Iyer", "Rohan Mehta", "Sana Qureshi", "Dev Patel", "Ananya Bose", "Vikram Shetty", "Priya Menon", "Farhan Ali", "Nisha Kulkarni", "Joel D'Souza",
  "Tara Singh", "Imran Sheikh", "Lakshmi Reddy", "Karan Malhotra", "Divya Krishnan", "Neel Banerjee", "Aditi Joshi", "Samuel Thomas", "Ritu Chauhan", "Harsh Vardhan", "Pooja Desai", "Zoya Khan",
];
/** The same first and last names in other pairs, so there are plenty of guests who came once or twice. */
const MORE_GUESTS = [1, 6, 11, 16, 21, 2, 7].flatMap((step) => GUESTS.map((name, i) => `${name.split(" ")[0]} ${GUESTS[(i + step) % GUESTS.length]!.split(" ")[1]}`));
const DAYS_BACK = 125;

/** The same number every time, spread out enough to look unplanned. */
const mix = (n: number) => Math.imul(n + 1, 2654435761) >>> 16;

/** About four months of invented stays, up to guests who are there today. */
function history(slugs: string[], today: string) {
  return slugs.flatMap((slug, i) => {
    const stays = [];
    for (let n = 0, start = -DAYS_BACK + (mix(i) % 9); start <= 0; n++) {
      const seed = mix(i * 101 + n);
      const nights = 2 + (seed % 4);
      // The sample bookings still to come begin three days from now.
      if (start + nights <= 2) {
        stays.push({
          slug, reference: `SAMPLE-past-${slug}-${n}`, check_in: addDays(today, start), check_out: addDays(today, start + nights),
          status: seed % 17 === 0 ? "cancelled" : "confirmed",
        });
      }
      start += nights + (mix(seed) % 7);
    }
    return stays;
  });
}

/** Gives sample bookings a history, a price and an invented guest. Safe to repeat, and never changes a real booking. */
export async function fillSampleBookings(db: Db, today: string) {
  await db.query(`
    INSERT INTO app.profiles (name, email)
    SELECT name, 'guest-' || n || '@sample.invalid' FROM unnest($1::text[]) WITH ORDINALITY AS g (name, n)
    ON CONFLICT (email) DO NOTHING`, [GUESTS]);

  const stays = await db.query<{ slug: string }>(`
    SELECT slug FROM app.stays s WHERE is_demo
      AND NOT EXISTS (SELECT 1 FROM app.bookings b WHERE b.stay_id = s.id AND NOT b.is_demo)
      AND NOT EXISTS (SELECT 1 FROM app.bookings b WHERE b.reference LIKE 'SAMPLE-past-%')
    ORDER BY position`);
  await db.query(`
    INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, is_demo)
    SELECT b.reference, s.id, b.check_in, b.check_out, 2, b.status, true
    FROM jsonb_to_recordset($1::jsonb) AS b (slug text, reference text, check_in date, check_out date, status text)
    JOIN app.stays s ON s.slug = b.slug
    WHERE NOT EXISTS (
      SELECT 1 FROM app.bookings o WHERE o.stay_id = s.id AND app.takes_nights(o.status) AND o.check_in < b.check_out AND o.check_out > b.check_in)
    ON CONFLICT (reference) DO NOTHING`, [JSON.stringify(history(stays.map((s) => s.slug), today))]);

  await db.query(`
    WITH priced AS (
      SELECT b.id, s.price, s.cleaning, s.price * (b.check_out - b.check_in) AS subtotal, 1 + h.n % s.guests AS guests, p.id AS profile_id,
        least(b.check_in::timestamptz - make_interval(days => 2 + h.n % 30, mins => h.n % 1440), now() - make_interval(hours => 1 + h.n % 300)) AS created_at
      FROM app.bookings b
      JOIN app.stays s ON s.id = b.stay_id
      CROSS JOIN LATERAL (SELECT (hashtext(b.reference) & 65535) AS n) h
      JOIN app.profiles p ON p.email = 'guest-' || (1 + h.n % $1::int) || '@sample.invalid'
      WHERE b.is_demo AND NOT b.made_by_owner AND b.total = 0 AND b.status IN ('confirmed', 'cancelled')
    )
    UPDATE app.bookings b SET nightly = x.price, subtotal = x.subtotal, cleaning = x.cleaning, service = round(x.subtotal * $2::numeric / 100),
      total = x.subtotal + x.cleaning + round(x.subtotal * $2::numeric / 100), guests = x.guests, profile_id = coalesce(b.profile_id, x.profile_id),
      created_at = x.created_at, cancelled_at = CASE WHEN b.status = 'cancelled' THEN x.created_at + interval '1 day' END
    FROM priced x WHERE x.id = b.id`, [GUESTS.length, DEFAULT_SITE.booking.servicePercent]);
  await spreadGuests(db);
}

/** Shares the samples out so a few guests return often and most came once or twice. Done once, and only between invented guests. */
async function spreadGuests(db: Db) {
  const added = await db.query(`
    INSERT INTO app.profiles (name, email)
    SELECT name, 'guest-' || $2::int + n || '@sample.invalid' FROM unnest($1::text[]) WITH ORDINALITY AS g (name, n)
    ON CONFLICT (email) DO NOTHING RETURNING id`, [MORE_GUESTS, GUESTS.length]);
  if (!added.length) return;
  await db.query(`
    UPDATE app.bookings b SET profile_id = p.id
    FROM app.bookings o
    JOIN app.profiles old ON old.id = o.profile_id AND old.email LIKE 'guest-%@sample.invalid'
    CROSS JOIN LATERAL (SELECT 1 + floor($1::int * power((hashtext(o.reference || '-who') & 65535) / 65536.0, 1.4))::int AS n) pick
    JOIN app.profiles p ON p.email = 'guest-' || pick.n || '@sample.invalid'
    WHERE o.id = b.id AND o.is_demo`, [GUESTS.length + MORE_GUESTS.length]);
}
