import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { addDays, todayInIndia } from "../src/dates.js";
import type { Calendar, Day, DayEntry } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());

const add = (slug: string, reference: string, checkIn: string, checkOut: string, { status = "confirmed", name = "Asha Pillai" } = {}) =>
  app.db.query(`
    INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, contact_name)
    SELECT $2, id, $3, $4, 2, $5, $6 FROM app.stays WHERE slug = $1`, [slug, reference, checkIn, checkOut, status, status === "blocked" ? null : name]);
async function splitHome() {
  await app.db.query("UPDATE app.rooms r SET name = 'Front' FROM app.stays s WHERE s.id = r.stay_id AND s.slug = 'saltline-house'");
  await app.db.query("INSERT INTO app.rooms (stay_id, name, sleeps, position) SELECT id, n, 2, p FROM app.stays, unnest(ARRAY['Back', 'Roof']) WITH ORDINALITY AS r (n, p) WHERE slug = 'saltline-house'");
}
const inRoom = async (room: string, reference: string, checkIn: string, checkOut: string, status = "confirmed") => {
  await app.db.tx(async (t) => {
    await t.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, whole_home) SELECT $1, id, $2, $3, 1, $4, false FROM app.stays WHERE slug = 'saltline-house'", [reference, checkIn, checkOut, status]);
    await t.query("INSERT INTO app.booking_rooms (booking_id, room_id) SELECT b.id, r.id FROM app.bookings b JOIN app.rooms r ON r.stay_id = b.stay_id AND r.name = $2 WHERE b.reference = $1", [reference, room]);
  });
};

test("the calendar shows what takes up nights, and counts the free ones", async () => {
  await add("saltline-house", "LEAVING", "2026-12-28", "2027-01-01");
  await add("saltline-house", "FIRST", "2027-01-01", "2027-01-03", { name: "Meera Nair" });
  await add("saltline-house", "OVER", "2027-01-27", "2027-02-04");
  await add("saltline-house", "AFTER", "2027-02-04", "2027-02-06");
  await add("saltline-house", "OFF", "2027-01-10", "2027-01-12", { status: "cancelled" });
  await add("the-net-loft", "SHUT", "2027-01-02", "2027-01-05", { status: "blocked" });
  const calendar = async (query = "") => (await app.inject(`/api/admin/calendar?days=28&${query}`)).json() as Calendar;
  const all = await calendar();
  assert.deepEqual([all.from, all.days, all.stays.length, all.freeByNight.length], ["2027-01-01", 28, 36, 28]);
  const row = (c: Calendar, slug: string) => c.stays.find((s) => s.slug === slug)!;
  assert.deepEqual(row(all, "saltline-house").entries.map((e) => [e.reference, e.state]), [["LEAVING", "past"], ["FIRST", "staying"], ["OVER", "upcoming"]]);
  assert.deepEqual(row(all, "saltline-house").entries[1], { reference: "FIRST", kind: "guest", state: "staying", guest: "Meera Nair", checkIn: "2027-01-01", checkOut: "2027-01-03", rooms: null, until: null, reason: null });
  // Nights of 1, 2, 27 and 28 January are taken.
  assert.equal(row(all, "saltline-house").free, 24);
  assert.deepEqual([row(all, "the-net-loft").entries[0]!.state, row(all, "the-net-loft").free, row(all, "ghat-top-room").free], ["blocked", 25, 28]);
  assert.deepEqual(all.freeByNight.slice(0, 5), [35, 34, 35, 35, 36]);

  await app.db.query("UPDATE app.stays SET status = 'hidden' WHERE slug = 'the-net-loft'");
  await app.db.query("UPDATE app.stays SET status = 'draft' WHERE slug = 'ghat-top-room'");
  const coast = await calendar("land=coast&from=2027-02-03");
  assert.equal(coast.stays.length, 6);
  assert.equal(row(coast, "the-net-loft").hidden, true);
  assert.equal(coast.freeByNight[0], 4);
  assert.equal((await calendar()).stays.length, 35);
  for (const bad of ["from=2027-02-30", "from=9999-12-31", "from=0002-01-01", "land=moon", "days=0", "days=32"])
    assert.equal((await app.inject(`/api/admin/calendar?${bad}`)).statusCode, 400, bad);
});

test("two rooms taken on one night make one home fewer, not two", async () => {
  await splitHome();
  await inRoom("Front", "A", "2027-01-02", "2027-01-04");
  await inRoom("Back", "B", "2027-01-02", "2027-01-03", "blocked");
  const c = (await app.inject("/api/admin/calendar")).json() as Calendar;
  assert.deepEqual([c.days, c.freeByNight], [7, [36, 35, 35, 36, 36, 36, 36]]);
  const home = c.stays.find((s) => s.slug === "saltline-house")!;
  assert.deepEqual([home.rooms.map((r) => r.name), home.roomsFree, home.free], [["Front", "Back", "Roof"], [3, 1, 2, 3, 3, 3, 3], 5]);
  assert.deepEqual(home.entries.map((e) => [e.reference, e.rooms!.map((r) => r.name)]), [["A", ["Front"]], ["B", ["Back"]]]);
  await add("saltline-house", "ALL", "2027-01-05", "2027-01-06");
  const one = (await app.inject("/api/admin/calendar?days=31&home=saltline-house")).json() as Calendar;
  assert.deepEqual([one.stays.length, one.days, one.stays[0]!.roomsFree[4], one.stays[0]!.entries[2]!.rooms], [1, 31, 0, null]);
  assert.deepEqual(((await app.inject("/api/admin/calendar?home=nowhere")).json() as Calendar).stays, []);
  const loft = (await app.inject("/api/admin/calendar?home=the-net-loft")).json() as Calendar;
  assert.deepEqual([loft.stays[0]!.rooms, loft.stays[0]!.roomsFree], [[], []]);
});

test("a stay in a room that's since been archived still shows, with the room's name", async () => {
  await splitHome();
  await inRoom("Roof", "OLD", "2026-12-20", "2026-12-23");
  await app.db.query("UPDATE app.rooms SET archived = true WHERE name = 'Roof'");
  const c = (await app.inject("/api/admin/calendar?from=2026-12-19&home=saltline-house")).json() as Calendar;
  assert.deepEqual(c.stays[0]!.entries.map((e) => [e.reference, e.rooms![0]!.name]), [["OLD", "Roof"]]);
  assert.deepEqual(c.stays[0]!.roomsFree, [2, 2, 2, 2, 2, 2, 2]);
});

test("a finished hold isn't on the calendar", async () => {
  await add("saltline-house", "HOLD", "2027-01-02", "2027-01-04", { status: "held" });
  const count = async () => ((await app.inject("/api/admin/calendar?home=saltline-house")).json() as Calendar).stays[0]!.entries.length;
  assert.equal(await count(), 1);
  await app.db.query("UPDATE app.bookings SET held_until = clock_timestamp() - interval '1 second'");
  assert.equal(await count(), 0);
});

test("one day's comings and goings", async () => {
  // Holds end by the real clock, so this test lives in the real today.
  const today = todayInIndia();
  app.setToday(today);
  const day = (n: number) => addDays(today, n);
  await splitHome();
  await add("the-net-loft", "IN", day(5), day(7));
  await add("deodar-cottage", "OUT", day(3), day(5));
  await add("khejri-courtyard", "THERE", day(4), day(6), { name: "Dev Patel" });
  await add("red-gate-haveli", "SHUT", day(5), day(6), { status: "blocked" });
  await add("sal-forest-lodge", "HOLD", day(5), day(6), { status: "held" });
  await inRoom("Back", "ROOM", day(4), day(6), "blocked");
  await add("blue-door-flat", "ENDS", day(20), day(22), { status: "held" });
  await add("canopy-room", "MIDNIGHT", day(5), day(8), { status: "held" });
  await app.db.query("UPDATE app.bookings SET held_until = ($2 || ' 23:30+05:30')::timestamptz WHERE reference = $1", ["ENDS", day(5)]);
  await app.db.query("UPDATE app.bookings SET held_until = ($2 || ' 00:00+05:30')::timestamptz WHERE reference = $1", ["MIDNIGHT", day(6)]);
  await app.db.query("UPDATE app.stays SET status = 'hidden' WHERE slug = 'slow-water-boat'");
  const d = (await app.inject(`/api/admin/day?date=${day(5)}`)).json() as Day;
  const refs = (list: DayEntry[]) => list.map((e) => e.reference).sort();
  assert.deepEqual([d.today, d.date], [today, day(5)]);
  assert.deepEqual([refs(d.arriving), refs(d.leaving), refs(d.staying), refs(d.blocked), refs(d.held), refs(d.holdsEnding)],
    [["IN"], ["OUT"], ["THERE"], ["ROOM", "SHUT"], ["HOLD", "MIDNIGHT"], ["ENDS", "MIDNIGHT"]]);
  assert.deepEqual([d.staying[0]!.stay, d.staying[0]!.slug, d.staying[0]!.guest], ["Khejri Courtyard", "khejri-courtyard", "Dev Patel"]);
  const free = d.freeHomes.map((h) => h.slug);
  // 35 on sale, less the five taken whole and the one with a room blocked.
  assert.equal(free.length, 29);
  assert.ok(free.includes("deodar-cottage") && free.includes("blue-door-flat") && !free.includes("saltline-house") && !free.includes("slow-water-boat"));
  assert.deepEqual(d.freeRooms.map((h) => [h.slug, h.rooms.map((r) => r.name)]), [["saltline-house", ["Front", "Roof"]]]);
  assert.ok((await app.inject(`/api/admin/day?date=${day(5)}&land=coast`)).json().staying.length === 0);
  assert.equal((await app.inject("/api/admin/day?date=soon")).statusCode, 400);
});
