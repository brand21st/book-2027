import type { Db } from "./db.js";
import type { SaveRoomsDto } from "./dto.js";
import { HttpError } from "./errors.js";
import { CLASH, takesNights } from "./nights.js";
import type { Clash, HomeRooms, Room } from "./types.js";

const WHOLE = "Whole home";

/** The rooms in each home. One room in use means the home is only rented whole. */
export class RoomsStore {
  constructor(private readonly db: Db) {}

  async rooms(slug: string): Promise<HomeRooms> {
    const { home } = await this.read(this.db, slug);
    return home;
  }

  /** Replaces a home's list of rooms, in the order given. A room left out is archived, and whatever used it keeps its history. */
  save(slug: string, { version, rooms }: SaveRoomsDto, today: string): Promise<HomeRooms> {
    return this.db.tx(async (t) => {
      await t.query("SELECT 1 FROM app.stays WHERE slug = $1 FOR NO KEY UPDATE", [slug]);
      const { home, stayId, inUse } = await this.read(t, slug);
      if (home.version !== version) throw new HttpError(409, "These rooms were changed after you opened them.", { latest: home });
      if (!home.rooms.length && rooms.length < 2) throw new HttpError(400, "Add at least two rooms, or keep the home whole.");
      if (new Set(rooms.map((r) => r.name.toLowerCase())).size < rooms.length) throw new HttpError(400, "Give each room its own name.");

      // The first real room takes over from the whole home, along with everything booked in it.
      const wanted = rooms.map((r, i) => ({ ...r, id: r.id ?? (!home.rooms.length && i === 0 ? inUse[0]!.id : null) }));
      const kept = wanted.flatMap((r) => r.id ?? []);
      if (new Set(kept).size < kept.length) throw new HttpError(400, "Each room can only be in the list once.");
      if (!kept.every((id) => inUse.some((r) => r.id === id))) throw new HttpError(400, "One of those rooms isn't in use at this home any more.");

      await this.archive(t, inUse.filter((r) => !kept.includes(r.id)).map((r) => r.id), today);
      // Names are unique, so two rooms swapping theirs need a step in between.
      await t.query("UPDATE app.rooms SET name = id::text WHERE id = ANY ($1::uuid[])", [kept]);
      const list = JSON.stringify(wanted.map((r, position) => ({ ...r, position, name: wanted.length === 1 ? WHOLE : r.name })));
      const LIST = "jsonb_to_recordset($1::jsonb) AS n (id uuid, name text, sleeps integer, position integer)";
      await t.query(`UPDATE app.rooms r SET name = n.name, sleeps = n.sleeps, position = n.position FROM ${LIST} WHERE r.id = n.id`, [list]);
      await t.query(`INSERT INTO app.rooms (stay_id, name, sleeps, position) SELECT $2, name, sleeps, position FROM ${LIST} WHERE id IS NULL`, [list, stayId]);
      // Whoever has the whole home has the new rooms too. A hold that has ended but isn't marked yet still needs a room, so this goes by status alone.
      await t.query(`
        INSERT INTO app.booking_rooms (booking_id, room_id)
        SELECT b.id, r.id FROM app.bookings b JOIN app.rooms r ON r.stay_id = b.stay_id AND NOT r.archived
        WHERE b.stay_id = $1 AND b.whole_home AND app.takes_nights(b.status) AND b.check_out > $2::date
        ON CONFLICT (booking_id, room_id) DO NOTHING`, [stayId, today]);
      // The last room is the home now, so whoever has it has the whole home.
      if (wanted.length === 1) await t.query(`UPDATE app.bookings b SET whole_home = true WHERE b.stay_id = $1 AND NOT b.whole_home AND ${takesNights("b")} AND b.check_out > $2::date`, [stayId, today]);
      return (await this.read(t, slug)).home;
    });
  }

  private async archive(t: Db, ids: string[], today: string) {
    if (!ids.length) return;
    const clashes = await t.query<Clash>(`
      SELECT ${CLASH} FROM app.bookings b LEFT JOIN app.profiles p ON p.id = b.profile_id
      WHERE NOT b.whole_home AND ${takesNights("b")} AND b.check_out > $2::date
        AND EXISTS (SELECT 1 FROM app.booking_rooms x WHERE x.booking_id = b.id AND x.room_id = ANY ($1::uuid[]))
      ORDER BY b.check_in, b.reference`, [ids, today]);
    if (clashes.length) throw new HttpError(409, "A room you're removing has dates booked or closed. Move or release them first.", { clashes });
    await t.query("DELETE FROM app.booking_rooms x USING app.bookings b WHERE b.id = x.booking_id AND b.whole_home AND b.check_out > $2::date AND x.room_id = ANY ($1::uuid[])", [ids, today]);
    await t.query("UPDATE app.rooms SET archived = true WHERE id = ANY ($1::uuid[])", [ids]);
  }

  private async read(db: Db, slug: string) {
    const [stay] = await db.query<{ id: string; name: string; sleeps: number; rooms: Room[]; version: string }>(`
      SELECT s.id, s.name, s.guests AS sleeps, r.rooms, md5(r.rooms::text) AS version FROM app.stays s
      CROSS JOIN LATERAL (
        SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'sleeps', sleeps) ORDER BY position, name) AS rooms FROM app.rooms WHERE stay_id = s.id AND NOT archived
      ) r WHERE s.slug = $1`, [slug]);
    if (!stay) throw new HttpError(404, "There's no home with that address.");
    const home: HomeRooms = { slug, name: stay.name, sleeps: stay.sleeps, version: stay.version, rooms: stay.rooms.length > 1 ? stay.rooms : [] };
    return { home, stayId: stay.id, inUse: stay.rooms };
  }
}
