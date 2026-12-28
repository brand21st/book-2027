import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { isOverlap, openLocal, type Db, type LocalDb } from "../src/db.js";
import { migrationFiles } from "../src/migrate.js";

let template: LocalDb;
let db: LocalDb;
let stayId: string;
let otherRoom: string;
let r1: string;
let r2: string;

const STAY = `
  INSERT INTO app.stays (slug, name, place, state, land, kind, price, cleaning, guests, bedrooms, beds, baths,
    arrival_from, arrival_time, summary, about, amenities, rules, host_name, host_since, host_note)
  VALUES ($1, 'A stay', 'Agonda', 'Goa', 'coast', 'Studio', 1000, 0, 2, 1, 1, 1, 'Station', '5 min', 'Short', '{}', '{}', '{}', 'Asha', 2020, 'Hello')
  RETURNING id`;
const idOf = async (to: Pick<Db, "query">, sql: string, params: unknown[]) => (await to.query<{ id: string }>(sql, params))[0]!.id;

before(async () => {
  template = await openLocal();
  stayId = await idOf(template, STAY, ["first"]);
  const other = await idOf(template, STAY, ["second"]);
  r1 = await idOf(template, "SELECT id FROM app.rooms WHERE stay_id = $1", [stayId]);
  r2 = await idOf(template, "INSERT INTO app.rooms (stay_id, name, sleeps, position) VALUES ($1, 'Blue room', 2, 1) RETURNING id", [stayId]);
  otherRoom = await idOf(template, "SELECT id FROM app.rooms WHERE stay_id = $1", [other]);
});
beforeEach(async () => { db = await template.clone(); });
afterEach(() => db.close());
after(() => template.close());

const add = (to: Db, reference: string, from: string, until: string, status: string, wholeHome: boolean, heldUntil: Date | null = null) =>
  idOf(to, `INSERT INTO app.bookings (reference, stay_id, check_in, check_out, status, guests, whole_home, held_until)
    VALUES ($1, $2, $3, $4, $5, 2, $6, $7) RETURNING id`, [reference, stayId, from, until, status, wholeHome, heldUntil]);
const whole = (reference: string, from: string, until: string, status = "confirmed", heldUntil: Date | null = null) => add(db, reference, from, until, status, true, heldUntil);
const take = (reference: string, rooms: string[], from: string, until: string, status = "confirmed") => db.tx(async (t) => {
  const id = await add(t, reference, from, until, status, false);
  for (const room of rooms) await t.query("INSERT INTO app.booking_rooms (booking_id, room_id) VALUES ($1, $2)", [id, room]);
});
const statusOf = async (reference: string) => (await db.query<{ status: string }>("SELECT status FROM app.bookings WHERE reference = $1", [reference]))[0]!.status;
const refusedBy = (constraint: string) => (error: { constraint?: string }) => error.constraint === constraint;

test("a new stay has one room, the whole home", async () => {
  const id = await idOf(db, STAY, ["third"]);
  assert.deepEqual(await db.query("SELECT name, sleeps, archived FROM app.rooms WHERE stay_id = $1", [id]), [{ name: "Whole home", sleeps: 2, archived: false }]);
});

test("one room can't be taken twice, but two rooms can share nights", async () => {
  await take("A", [r1], "2027-03-01", "2027-03-05");
  await take("B", [r2], "2027-03-01", "2027-03-05");
  for (const status of ["held", "confirmed", "blocked"])
    await assert.rejects(take(`X-${status}`, [r1], "2027-03-04", "2027-03-06", status), isOverlap);
  await take("C", [r1], "2027-03-05", "2027-03-06");
});

test("the whole home and its rooms close each other", async () => {
  await take("ROOM", [r1], "2027-03-01", "2027-03-05");
  await assert.rejects(whole("HOME", "2027-03-04", "2027-03-06"), isOverlap);
  await whole("HOME2", "2027-04-01", "2027-04-03");
  await assert.rejects(take("ROOM2", [r2], "2027-04-02", "2027-04-04"), isOverlap);
});

test("a finished hold gives way to the next booking, one still running doesn't", async () => {
  await whole("HOLD", "2027-06-01", "2027-06-03", "held", new Date(Date.now() - 60_000));
  await whole("NEXT", "2027-06-01", "2027-06-03");
  assert.equal(await statusOf("HOLD"), "expired");
  await whole("LATER", "2027-07-01", "2027-07-03", "held", new Date(Date.now() + 60_000));
  await assert.rejects(whole("NO", "2027-07-02", "2027-07-04"), isOverlap);
});

test("a booking always has a room, and only from its own home", async () => {
  await assert.rejects(take("NONE", [], "2027-05-01", "2027-05-03"), refusedBy("booking_has_room"));
  await assert.rejects(take("OTHER", [otherRoom], "2027-05-01", "2027-05-03"), (error: { code?: string }) => error.code === "23503");
  await take("ONE", [r1], "2027-05-01", "2027-05-03");
  await assert.rejects(db.query("DELETE FROM app.booking_rooms"), refusedBy("booking_has_room"));
});

test("room nights follow the booking's dates and status", async () => {
  await take("MOVE", [r1], "2027-03-01", "2027-03-03");
  await db.query("UPDATE app.bookings SET check_in = '2027-03-10', check_out = '2027-03-12' WHERE reference = 'MOVE'");
  await whole("FREED", "2027-03-01", "2027-03-03");
  await assert.rejects(whole("CLASH", "2027-03-11", "2027-03-13"), isOverlap);
  await db.query("UPDATE app.bookings SET status = 'cancelled' WHERE reference = 'MOVE'");
  await whole("AFTER", "2027-03-11", "2027-03-13");
});

test("an edit is noticed, and a stay can be removed after its bookings", async () => {
  await whole("X", "2027-03-01", "2027-03-03");
  const at = () => db.query("SELECT updated_at::text FROM app.bookings");
  const before = await at();
  await db.query("UPDATE app.bookings SET note = 'Late arrival'");
  assert.notDeepEqual(await at(), before);
  await db.query("DELETE FROM app.bookings WHERE stay_id = $1", [stayId]);
  await db.query("DELETE FROM app.stays WHERE id = $1", [stayId]);
});

test("bookings made before there were rooms keep their nights", async () => {
  const lite = await PGlite.create({ extensions: { btree_gist } });
  const files = await migrationFiles();
  const at = files.findIndex((f) => f.name.includes("rooms_and_holds"));
  assert.ok(at > 0, "the rooms migration exists");
  for (const { sql } of files.slice(0, at)) await lite.exec(sql);
  const id = (await lite.query<{ id: string }>(STAY, ["old"])).rows[0]!.id;
  const old = (reference: string, from: string, until: string, status: string) =>
    lite.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status) VALUES ($1, $2, $3, $4, 2, $5)", [reference, id, from, until, status]);
  await old("A", "2027-01-01", "2027-01-05", "confirmed");
  await old("B", "2027-01-01", "2027-01-05", "cancelled");
  await old("C", "2027-02-01", "2027-02-05", "blocked");
  await lite.exec(files[at]!.sql);
  assert.deepEqual((await lite.query("SELECT reference, whole_home, block_reason FROM app.bookings ORDER BY reference")).rows,
    [{ reference: "A", whole_home: true, block_reason: null }, { reference: "B", whole_home: true, block_reason: null }, { reference: "C", whole_home: true, block_reason: "other" }]);
  assert.deepEqual((await lite.query("SELECT count(*)::int AS rows, (count(*) FILTER (WHERE takes_nights))::int AS taking FROM app.booking_rooms")).rows, [{ rows: 3, taking: 2 }]);
  await assert.rejects(old("D", "2027-02-04", "2027-02-06", "confirmed"), isOverlap);
  await lite.close();
});
