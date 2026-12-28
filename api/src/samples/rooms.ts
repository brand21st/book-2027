import { addDays } from "../dates.js";
import type { Db } from "../db.js";
import { takesNights } from "../nights.js";
import { RoomsStore } from "../rooms.store.js";
import type { DateRange } from "../types.js";

const ROOMS: Record<string, [name: string, sleeps: number][]> = {
  "saltline-house": [["Sea room", 2], ["Garden room", 2], ["Loft", 2]],
  "deodar-cottage": [["Orchard room", 2], ["Attic room", 2]],
  "khejri-courtyard": [["Courtyard room", 2], ["Roof room", 2]],
  "red-gate-haveli": [["Painted room", 3], ["Balcony room", 2]],
  "sal-forest-lodge": [["North room", 2], ["South room", 2], ["River room", 2], ["Long room", 2]],
  "blue-door-flat": [["Street room", 2], ["Quiet room", 2]],
};

interface Entry { slug: string; room?: string; from: number; nights: number; status: "blocked" | "held" | "confirmed"; reason?: string; name?: string; phone?: string; note?: string; hours?: number; total?: number }
/** from is the earliest first night, in days from today. The first free nights after it are used. */
const ENTRIES: Entry[] = [
  { slug: "saltline-house", room: "Garden room", from: 1, nights: 2, status: "blocked", reason: "repairs", note: "New window frame" },
  { slug: "red-gate-haveli", from: 8, nights: 3, status: "blocked", reason: "own_use", note: "Family visit" },
  { slug: "khejri-courtyard", room: "Roof room", from: 1, nights: 4, status: "blocked", reason: "booked_elsewhere" },
  { slug: "saltline-house", room: "Sea room", from: 6, nights: 3, status: "held", name: "Leela Fernandes", phone: "+91 00000 00001", hours: 24, note: "Waiting for flight times" },
  { slug: "blue-door-flat", from: 9, nights: 2, status: "held", name: "Omar Siddiqui", phone: "+91 00000 00002", hours: 72 },
  { slug: "sal-forest-lodge", room: "River room", from: 2, nights: 2, status: "confirmed", name: "Gita Rawat", phone: "+91 00000 00003", total: 7000 },
  { slug: "deodar-cottage", room: "Attic room", from: 1, nights: 3, status: "confirmed", name: "Peter Lobo", phone: "+91 00000 00004", total: 8400 },
];

/** Gives six sample homes rooms, with some dates blocked, held and booked in them. Safe to repeat, and leaves homes with a real booking alone. */
export async function fillSampleRooms(db: Db, today: string) {
  const homes = await db.query<{ slug: string }>(`
    SELECT s.slug FROM app.stays s WHERE s.is_demo AND s.slug = ANY ($1::text[])
      AND NOT EXISTS (SELECT 1 FROM app.bookings b WHERE b.stay_id = s.id AND NOT b.is_demo)
      AND NOT EXISTS (SELECT 1 FROM app.bookings b WHERE b.reference LIKE 'SAMPLE-room-%')
      AND (SELECT count(*) FROM app.rooms r WHERE r.stay_id = s.id) = 1`, [Object.keys(ROOMS)]);
  const store = new RoomsStore(db);
  for (const { slug } of homes) {
    const { version } = await store.rooms(slug);
    await store.save(slug, { version, rooms: ROOMS[slug]!.map(([name, sleeps]) => ({ name, sleeps })) }, today);
  }

  for (const [i, e] of ENTRIES.entries()) {
    if (!homes.some((h) => h.slug === e.slug)) continue;
    // The room's own nights, or any room's when it's the whole home.
    const taken = await db.query<DateRange>(`
      SELECT b.check_in::text AS "checkIn", b.check_out::text AS "checkOut" FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id
      WHERE s.slug = $1 AND ${takesNights("b")} AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM app.booking_rooms x JOIN app.rooms r ON r.id = x.room_id WHERE x.booking_id = b.id AND r.name = $2))`, [e.slug, e.room ?? null]);
    let checkIn = addDays(today, e.from);
    const checkOut = () => addDays(checkIn, e.nights);
    while (taken.some((t) => t.checkIn < checkOut() && t.checkOut > checkIn)) checkIn = addDays(checkIn, 1);
    const [{ id }] = await db.query<{ id: string }>(`
      INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, whole_home, made_by_owner, block_reason, contact_name, contact_phone, note, held_until, nightly, subtotal, total, is_demo)
      SELECT $1, id, $3::date, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, now() + make_interval(hours => $13::integer), round($14::numeric / $15::integer), $14::integer, $14::integer, true
      FROM app.stays WHERE slug = $2 RETURNING id`,
    [`SAMPLE-room-${i + 1}`, e.slug, checkIn, checkOut(), e.total ? 2 : 0, e.status, !e.room, e.status === "confirmed", e.reason ?? null, e.name ?? null, e.phone ?? null, e.note ?? null, e.hours ?? null, e.total ?? 0, e.nights]) as [{ id: string }];
    if (e.room) await db.query("INSERT INTO app.booking_rooms (booking_id, room_id) SELECT b.id, r.id FROM app.bookings b JOIN app.rooms r ON r.stay_id = b.stay_id AND r.name = $2 AND NOT r.archived WHERE b.id = $1", [id, e.room]);
  }
}
