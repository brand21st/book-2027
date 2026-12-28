import { addDays } from "../dates.js";
import type { Db } from "../db.js";
import { DEFAULT_SITE } from "../site.store.js";
import { fillSampleBookings } from "./bookings.js";
import { fillSampleRooms } from "./rooms.js";
import { landingRows } from "./site.js";
import { listings } from "./stays.js";
import { townCentre } from "./towns.js";

const numbered = <T>(items: T[]) => items.map((item, position) => ({ ...item, position }));

/** Adds the invented stays that aren't there yet, marked as samples. Safe to repeat: whatever exists is left as it is. */
export function importSamples(db: Db, today: string, { bookings = true }: { bookings?: boolean } = {}) {
  return db.tx(async (t) => {
    const stays = listings.map((l, position) => {
      const { arrival, host, reviews: _r, photos: _p, ...rest } = l;
      const [lat, lng] = townCentre[l.place] ?? [null, null];
      return { ...rest, arrival_from: arrival.from, arrival_time: arrival.time, host_name: host.name, host_since: host.since, host_note: host.note, lat, lng, position };
    });
    // Everything goes over in a few large statements, so this stays quick when the database is far away.
    const added = await t.query<{ id: string; slug: string }>(`
      INSERT INTO app.stays (slug, name, place, state, land, kind, price, cleaning, guests, bedrooms, beds, baths, arrival_from, arrival_time,
        summary, about, amenities, rules, host_name, host_since, host_note, lat, lng, position, status, is_demo)
      SELECT slug, name, place, state, land, kind, price, cleaning, guests, bedrooms, beds, baths, arrival_from, arrival_time,
        summary, about, amenities, rules, host_name, host_since, host_note, lat, lng, position, 'live', true
      FROM jsonb_to_recordset($1::jsonb) AS s (slug text, name text, place text, state text, land text, kind text, price integer, cleaning integer,
        guests integer, bedrooms integer, beds integer, baths integer, arrival_from text, arrival_time text, summary text, about text[],
        amenities text[], rules text[], host_name text, host_since integer, host_note text, lat double precision, lng double precision, position integer)
      ON CONFLICT (slug) DO NOTHING
      RETURNING id, slug`, [JSON.stringify(stays)]);

    const samples = new Map(listings.map((l) => [l.slug, l]));
    const each = <T extends object>(pick: (slug: string) => T[]) => JSON.stringify(added.flatMap(({ id, slug }) => numbered(pick(slug)).map((item) => ({ ...item, stay_id: id }))));
    await t.query(`
      INSERT INTO app.stay_photos (stay_id, src, alt, caption, position)
      SELECT stay_id, src, alt, caption, position
      FROM jsonb_to_recordset($1::jsonb) AS p (stay_id uuid, src text, alt text, caption text, position integer)`, [each((slug) => samples.get(slug)!.photos)]);
    await t.query(`
      INSERT INTO app.reviews (stay_id, name, month, stars, text, position, is_demo)
      SELECT stay_id, name, month, stars, text, position, true
      FROM jsonb_to_recordset($1::jsonb) AS r (stay_id uuid, name text, month text, stars integer, text text, position integer)`, [each((slug) => samples.get(slug)!.reviews)]);

    await t.query(`
      INSERT INTO app.landing_rows (id, title, note, position, kind, settings)
      SELECT id, title, note, position, kind, settings
      FROM jsonb_to_recordset($1::jsonb) AS r (id text, title text, note text, position integer, kind text, settings jsonb)
      ON CONFLICT (id) DO NOTHING`, [JSON.stringify(numbered(landingRows).map((r) => ({ ...r, settings: r.kind === "filter" ? r.filter : { slugs: r.slugs } })))]);
    await t.query("INSERT INTO app.site_settings (key, value) SELECT key, value FROM jsonb_each($1::jsonb) ON CONFLICT (key) DO NOTHING", [JSON.stringify(DEFAULT_SITE)]);

    if (!bookings) return { stays: added.length, bookings: 0 };
    const nights = listings.flatMap(({ slug }, i) =>
      ([[3 + (i % 5), 2 + (i % 3)], [17 + (i % 6), 3], [38 + i, 4]] as const).map(([start, length]) => ({
        slug, reference: `SAMPLE-${slug}-${start}`, check_in: addDays(today, start), check_out: addDays(today, start + length),
      })));
    const booked = await t.query(`
      INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, is_demo)
      SELECT b.reference, s.id, b.check_in, b.check_out, 2, 'confirmed', true
      FROM jsonb_to_recordset($1::jsonb) AS b (slug text, reference text, check_in date, check_out date)
      JOIN app.stays s ON s.slug = b.slug AND s.is_demo
      WHERE NOT EXISTS (SELECT 1 FROM app.bookings other WHERE other.stay_id = s.id)
      RETURNING id`, [JSON.stringify(nights)]);
    await fillSampleBookings(t, today);
    await fillSampleRooms(t, today);
    return { stays: added.length, bookings: booked.length };
  });
}
