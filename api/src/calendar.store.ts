import { addDays, nightsBetween } from "./dates.js";
import type { Db } from "./db.js";
import { ENTRY, takesNights } from "./nights.js";
import type { Calendar, CalendarStay, Day, DayEntry, Land, Room } from "./types.js";

/** Rooms in use, in the owner's order. */
const IN_USE = `(SELECT jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sleeps', r.sleeps) ORDER BY r.position, r.name) FROM app.rooms r WHERE r.stay_id = s.id AND NOT r.archived)`;
const FROM = "app.bookings b JOIN app.stays s ON s.id = b.stay_id LEFT JOIN app.profiles p ON p.id = b.profile_id";

const takes = (e: DayEntry, night: string) => e.checkIn <= night && night < e.checkOut;
/** The rooms nobody has, given everything that takes a night. */
const freeRooms = (rooms: Room[], taking: DayEntry[]) => rooms.filter((room) => !taking.some((e) => !e.rooms || e.rooms.some((r) => r.id === room.id)));

/** What takes up nights, for the owner's calendar. */
export class CalendarStore {
  constructor(private readonly db: Db) {}

  /** Every published stay over some days. A guest leaving on the first morning is listed, though they take none of its nights. */
  async calendar(today: string, from: string, days: number, { land, home }: { land?: Land; home?: string }): Promise<Calendar> {
    const [stays, entries] = await Promise.all([
      this.db.query<Pick<CalendarStay, "slug" | "name" | "place" | "hidden" | "rooms">>(`
        SELECT s.slug, s.name, s.place, s.status = 'hidden' AS hidden, ${IN_USE} AS rooms FROM app.stays s
        WHERE s.status <> 'draft' AND ($1::text IS NULL OR s.land = $1) AND ($2::text IS NULL OR s.slug = $2) ORDER BY s.position, s.name`, [land ?? null, home ?? null]),
      this.entries(today, from, addDays(from, days), land, home),
    ]);
    const byStay = Map.groupBy(entries, (e) => e.slug);
    const freeByNight = Array<number>(days).fill(0);
    const nights = Array.from({ length: days }, (_, i) => addDays(from, i));
    return {
      today, from, days, freeByNight,
      stays: stays.map((stay) => {
        const here = byStay.get(stay.slug) ?? [];
        const rooms = stay.rooms.length > 1 ? stay.rooms : [];
        const roomsFree: number[] = [];
        let free = 0;
        nights.forEach((night, i) => {
          const taking = here.filter((e) => takes(e, night));
          if (rooms.length) roomsFree.push(freeRooms(rooms, taking).length);
          if (taking.length) return;
          free++;
          if (!stay.hidden) freeByNight[i]!++;
        });
        return { ...stay, rooms, roomsFree, free, entries: here.map(({ slug: _s, stay: _n, ...entry }) => entry) };
      }),
    };
  }

  async day(today: string, date: string, land?: Land): Promise<Day> {
    const [here, holdsEnding, stays] = await Promise.all([
      this.entries(today, date, addDays(date, 1), land),
      // A hold that ends at midnight ends with the day before.
      this.db.query<DayEntry>(`
        SELECT ${ENTRY}, s.slug, s.name AS stay FROM ${FROM}
        WHERE b.status = 'held' AND ${takesNights("b")} AND ((b.held_until - interval '1 second') AT TIME ZONE 'Asia/Kolkata')::date = $2::date AND ($3::text IS NULL OR s.land = $3)
        ORDER BY b.held_until, b.reference`, [today, date, land ?? null]),
      this.db.query<{ slug: string; name: string; place: string; rooms: Room[] }>(`
        SELECT s.slug, s.name, s.place, ${IN_USE} AS rooms FROM app.stays s WHERE s.status = 'live' AND ($1::text IS NULL OR s.land = $1) ORDER BY s.position, s.name`, [land ?? null]),
    ]);
    const tonight = here.filter((e) => takes(e, date));
    const booked = here.filter((e) => e.kind === "guest" || e.kind === "own");
    const day: Day = {
      today, date, holdsEnding, freeHomes: [], freeRooms: [],
      arriving: booked.filter((e) => e.checkIn === date),
      leaving: booked.filter((e) => e.checkOut === date),
      staying: booked.filter((e) => e.checkIn < date && date < e.checkOut),
      blocked: tonight.filter((e) => e.kind === "block"),
      held: tonight.filter((e) => e.kind === "hold"),
    };
    for (const { slug, name, place, rooms } of stays) {
      const taking = tonight.filter((e) => e.slug === slug);
      const left = freeRooms(rooms, taking);
      if (!taking.length) day.freeHomes.push({ slug, name, place });
      else if (left.length) day.freeRooms.push({ slug, name, rooms: left });
    }
    return day;
  }

  /** Whatever touches these days, up to but not including the last, guests leaving on the first morning included. */
  private entries(today: string, from: string, to: string, land?: Land, home?: string) {
    return this.db.query<DayEntry>(`
      SELECT ${ENTRY}, s.slug, s.name AS stay FROM ${FROM}
      WHERE ${takesNights("b")} AND b.check_in < $3::date AND b.check_out >= $2::date AND ($4::text IS NULL OR s.land = $4) AND ($5::text IS NULL OR s.slug = $5)
      ORDER BY b.check_in, b.reference`, [today, from, to, land ?? null, home ?? null]);
  }
}
