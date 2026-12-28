import { newReference } from "./bookings.store.js";
import { addDays, endOfHold, nightsBetween } from "./dates.js";
import { isDeadlock, isOverlap, type Db } from "./db.js";
import { GUESTS, TOTAL, type BlockDto, type ClashesQueryDto, type ConfirmDto, type EditEntryDto, type HoldDto } from "./dto.js";
import { HttpError } from "./errors.js";
import { indiaTime, KIND, ROOMS, STATE, takesNights, WHO } from "./nights.js";
import { SiteStore } from "./site.store.js";
import type { Clash, DateRange, EntryDetail, EntryKind } from "./types.js";

const MAX_BLOCK = 365;
const DAYS_AHEAD = 730;

/** What a new or changed entry saves, whichever kind it is. */
interface Saved extends DateRange { rooms?: string[]; note?: string; reason?: string; name?: string; phone?: string; until?: Date; guests?: number; total?: number }

function checkDates(today: string, kind: EntryKind, maxNights: number, { checkIn, checkOut }: DateRange, before?: DateRange) {
  const say = (message: string) => { throw new HttpError(400, message); };
  if (checkOut <= checkIn) say("The leaving day must be after the first night.");
  if (checkIn < today && checkIn !== before?.checkIn) say("The first night can't be before today.");
  if (checkOut < today) say("The leaving day can't be before today.");
  if (checkOut > addDays(today, DAYS_AHEAD)) say("Pick a leaving day within the next two years.");
  const nights = nightsBetween(checkIn, checkOut);
  if (kind === "block" && nights > MAX_BLOCK) say(`Dates can be blocked for up to ${MAX_BLOCK} nights.`);
  if (kind === "hold" && nights > maxNights) say(`Dates can be held for up to ${maxNights} nights.`);
  if (kind === "own" && nights > maxNights) say(`A booking can be up to ${maxNights} nights.`);
}

/** Blocks, holds and the owner's own bookings. The database refuses any night that's taken, so nothing here can overwrite one. */
export class EntriesStore {
  private readonly site: SiteStore;

  constructor(private readonly db: Db) {
    this.site = new SiteStore(db);
  }

  block(today: string, input: BlockDto) {
    return this.add(today, "block", input.stay, { ...input });
  }

  hold(today: string, input: HoldDto) {
    return this.add(today, "hold", input.stay, { ...input, until: this.endOf(input.checkIn, input.until) });
  }

  async entry(today: string, reference: string): Promise<EntryDetail> {
    const entry = await this.find(this.db, today, reference);
    if (!entry) throw new HttpError(404, "There's no entry with that reference.");
    return entry;
  }

  /** Everything that takes one of these nights in these rooms, or in the whole home when no rooms are given. */
  clashes({ stay, checkIn, checkOut, rooms, except }: ClashesQueryDto) {
    return this.db.query<Clash>(`
      SELECT b.reference, ${KIND} AS kind, ${WHO} AS guest, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", ${ROOMS} AS rooms, b.block_reason AS reason
      FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id LEFT JOIN app.profiles p ON p.id = b.profile_id
      WHERE s.slug = $1 AND ${takesNights("b")} AND b.check_in < $3::date AND b.check_out > $2::date AND b.reference IS DISTINCT FROM $5
        AND ($4::uuid[] IS NULL OR EXISTS (SELECT 1 FROM app.booking_rooms x WHERE x.booking_id = b.id AND x.room_id = ANY ($4::uuid[])))
      ORDER BY b.check_in, b.reference`, [stay, checkIn, checkOut, rooms ?? null, except ?? null]);
  }

  /** Replaces everything the owner can set on it. */
  async edit(today: string, reference: string, { version, until, ...input }: EditEntryDto) {
    const { maxNights } = await this.site.booking(); // Before the transaction, which has to keep to its own connection.
    return this.change(today, reference, version, async (t, entry) => {
      if (entry.kind === "block" && !input.reason) throw new HttpError(400, "Choose a reason.");
      if (entry.kind !== "block" && !input.name) throw new HttpError(400, "Add a name.");
      if (entry.kind === "own" && !input.guests) throw new HttpError(400, GUESTS);
      if (entry.kind === "own" && input.total == null) throw new HttpError(400, TOTAL);
      checkDates(today, entry.kind, maxNights, input, entry);
      // Leaving out the end time keeps the one it has.
      await this.save(t, reference, entry.kind, { ...input, until: entry.kind === "hold" ? this.endOf(input.checkIn, until ?? entry.until ?? undefined) : undefined });
    }, input);
  }

  /** Ends a block or hold, or cancels a booking the owner made. */
  release(today: string, reference: string, version: string) {
    return this.change(today, reference, version, async (t, entry) => {
      if (entry.kind === "own" && entry.checkIn <= today) throw new HttpError(409, "This stay has started. Bring the leaving day forward instead.");
      await t.query(entry.kind === "own"
        ? "UPDATE app.bookings SET status = 'cancelled', cancelled_at = now() WHERE reference = $1"
        : "UPDATE app.bookings SET status = 'released' WHERE reference = $1", [reference]);
    });
  }

  /** Turns a hold into a booking in one step, so nobody can take the nights in between. */
  confirm(today: string, reference: string, { version, guests, total }: ConfirmDto) {
    return this.change(today, reference, version, async (t, entry) => {
      if (entry.kind !== "hold") throw new HttpError(409, "Only a hold can become a booking.");
      await t.query(`
        UPDATE app.bookings SET status = 'confirmed', made_by_owner = true, held_until = NULL, guests = $2, total = $3::integer, subtotal = $3::integer,
          nightly = round($3::numeric / (check_out - check_in)), cleaning = 0, service = 0
        WHERE reference = $1`, [reference, guests, total]);
    });
  }

  private endOf(firstNight: string, until?: string) {
    const now = new Date();
    const end = endOfHold(firstNight, until, now);
    if (Number.isNaN(end.getTime())) throw new HttpError(400, "Pick an end time.");
    if (end <= now) throw new HttpError(400, "Pick an end time that's still to come.");
    return end;
  }

  private async add(today: string, kind: "block" | "hold", stay: string, input: Saved) {
    checkDates(today, kind, (await this.site.booking()).maxNights, input);
    const reference = newReference();
    return this.guarded({ stay, ...input }, async (t) => {
      const rows = await t.query(`
        INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, whole_home)
        SELECT $1, id, $3::date, $4::date, 0, $5, $6 FROM app.stays WHERE slug = $2 FOR NO KEY UPDATE RETURNING id`,
      [reference, stay, input.checkIn, input.checkOut, kind === "block" ? "blocked" : "held", !input.rooms]);
      if (!rows.length) throw new HttpError(404, "There's no home with that address.");
      await this.save(t, reference, kind, input);
      return (await this.find(t, today, reference))!;
    });
  }

  /** One change to something already on the calendar, made only if nobody changed it since the owner opened it. */
  private async change(today: string, reference: string, version: string, work: (t: Db, entry: EntryDetail) => Promise<void>, nights?: DateRange & { rooms?: string[] }) {
    const { slug: stay } = await this.entry(today, reference);
    return this.guarded({ stay, except: reference, ...nights }, async (t) => {
      await t.query("SELECT 1 FROM app.stays WHERE slug = $1 FOR NO KEY UPDATE", [stay]);
      const entry = (await this.find(t, today, reference))!;
      if (entry.kind === "guest") throw new HttpError(403, "Bookings made by guests can't be changed here yet.");
      if (!entry.changeable) throw new HttpError(409, entry.kind === "hold" ? "This hold has ended. Make a new one." : "These dates are over, so they can't be changed.", { latest: entry });
      if (entry.version !== version) throw new HttpError(409, "This was changed after you opened it.", { latest: entry });
      await work(t, entry);
      return (await this.find(t, today, reference))!;
    });
  }

  /** Runs a change in one transaction. When it hits taken nights, the answer says who has them. */
  private async guarded<T>(nights: { stay: string; except?: string; rooms?: string[] } & Partial<DateRange>, work: (t: Db) => Promise<T>): Promise<T> {
    const run = () => this.db.tx(work);
    try {
      return await run().catch((error) => { if (isDeadlock(error)) return run(); throw error; });
    } catch (error) {
      if (!isOverlap(error)) throw error;
      const { stay, checkIn, checkOut, rooms, except } = nights;
      throw new HttpError(409, "Some of those nights are taken.", { clashes: await this.clashes({ stay, checkIn: checkIn!, checkOut: checkOut!, rooms, except }) });
    }
  }

  /** Rooms are cleared first, so an old room on new dates can't look like a clash. */
  private async save(t: Db, reference: string, kind: EntryKind, { rooms, ...e }: Saved) {
    if (rooms) await this.checkRooms(t, reference, rooms);
    await t.query("DELETE FROM app.booking_rooms WHERE booking_id = (SELECT id FROM app.bookings WHERE reference = $1)", [reference]);
    const own = kind === "own";
    await t.query(`
      UPDATE app.bookings SET check_in = $2::date, check_out = $3::date, whole_home = $4, note = $5, block_reason = $6, contact_name = $7, contact_phone = $8, held_until = $9,
        guests = coalesce($10::integer, guests), total = coalesce($11::integer, total), subtotal = coalesce($11::integer, subtotal),
        nightly = coalesce(round($11::numeric / ($3::date - $2::date)), nightly)
      WHERE reference = $1`,
    [reference, e.checkIn, e.checkOut, !rooms, e.note || null, kind === "block" ? e.reason : null, kind === "block" ? null : e.name, kind === "block" ? null : e.phone || null,
      e.until ?? null, own ? e.guests : null, own ? e.total : null]);
    if (rooms) await t.query("INSERT INTO app.booking_rooms (booking_id, room_id) SELECT b.id, r FROM app.bookings b, unnest($2::uuid[]) AS r WHERE b.reference = $1", [reference, [...new Set(rooms)]]);
  }

  private async checkRooms(t: Db, reference: string, rooms: string[]) {
    const inUse = await t.query<{ id: string }>("SELECT r.id FROM app.rooms r JOIN app.bookings b ON b.stay_id = r.stay_id WHERE b.reference = $1 AND NOT r.archived", [reference]);
    if (inUse.length === 1) throw new HttpError(400, "This home is only rented whole.");
    if (!rooms.every((id) => inUse.some((r) => r.id === id))) throw new HttpError(400, "One of those rooms isn't in use at this home any more.");
  }


  private async find(db: Db, today: string, reference: string): Promise<EntryDetail | undefined> {
    const [entry] = await db.query<EntryDetail>(`
      SELECT b.reference, ${KIND} AS kind, ${STATE} AS state, ${WHO} AS guest, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", ${ROOMS} AS rooms,
        ${indiaTime("b.held_until")} AS until, b.block_reason AS reason, s.slug, s.name AS stay, extract(epoch FROM b.updated_at)::text AS version,
        coalesce(p.phone, b.contact_phone) AS phone, b.note, b.guests, b.total,
        CASE WHEN b.whole_home THEN s.price * (b.check_out - b.check_in) + s.cleaning END AS "usualTotal",
        ${takesNights("b")} AND b.check_out > $1::date AS changeable
      FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id LEFT JOIN app.profiles p ON p.id = b.profile_id WHERE b.reference = $2`, [today, reference]);
    return entry;
  }
}
