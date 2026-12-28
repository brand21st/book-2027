import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { Clash, HomeRooms } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());

const URL = "/api/admin/stays/saltline-house/rooms";
const headers = { "x-otla-admin": "1" };
const read = async () => (await app.inject(URL)).json() as HomeRooms;
type NewRoom = { id?: string; name: string; sleeps: number };
const put = (version: string, rooms: NewRoom[]) => app.inject({ method: "PUT", url: URL, headers, payload: { version, rooms } });
const save = async (rooms: NewRoom[]) => {
  const res = await put((await read()).version, rooms);
  assert.equal(res.statusCode, 200, res.body);
  return res.json() as HomeRooms;
};
async function refused(rooms: NewRoom[], status: number, message: string | RegExp) {
  const res = await put((await read()).version, rooms);
  const body = res.json() as { error: string; clashes?: Clash[] };
  assert.equal(res.statusCode, status, res.body);
  if (typeof message === "string") assert.equal(body.error, message);
  else assert.match(body.error, message);
  return body;
}
const FRONT = { name: "Front room", sleeps: 2 };
const BACK = { name: "Back room", sleeps: 3 };
const ROOF = { name: "Roof room", sleeps: 1 };
const booking = (reference: string, from: string, to: string) => app.db.query(
  "INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status) SELECT $1, id, $2, $3, 2, 'confirmed' FROM app.stays WHERE slug = 'saltline-house'", [reference, from, to]);
const block = (from: string, to: string, rooms?: string[]) =>
  app.inject({ method: "POST", url: "/api/admin/blocks", headers, payload: { stay: "saltline-house", checkIn: from, checkOut: to, reason: "repairs", rooms } });
const roomsOf = async (reference: string) => (await app.db.query<{ name: string }>(
  "SELECT r.name FROM app.booking_rooms x JOIN app.rooms r ON r.id = x.room_id JOIN app.bookings b ON b.id = x.booking_id WHERE b.reference = $1 ORDER BY r.position", [reference])).map((r) => r.name);

test("a whole-only home shows no rooms until two are added", async () => {
  const before = await read();
  assert.deepEqual([before.slug, before.name, before.sleeps, before.rooms], ["saltline-house", "Saltline House", 6, []]);
  const [{ id }] = await app.db.query<{ id: string }>("SELECT r.id FROM app.rooms r JOIN app.stays s ON s.id = r.stay_id WHERE s.slug = 'saltline-house'") as [{ id: string }];
  await refused([FRONT], 400, "Add at least two rooms, or keep the home whole.");
  const { rooms, version } = await save([FRONT, BACK]);
  assert.deepEqual(rooms.map(({ name, sleeps }) => ({ name, sleeps })), [FRONT, BACK]);
  assert.equal(rooms[0]!.id, id);
  assert.notEqual(version, before.version);
  assert.deepEqual(await read(), { ...before, version, rooms });
});

test("whole-home bookings still to come take a new room too, past ones don't", async () => {
  await booking("PAST", "2026-12-20", "2026-12-24");
  await booking("NEXT", "2027-02-01", "2027-02-04");
  const { rooms } = await save([FRONT, BACK]);
  assert.deepEqual([await roomsOf("NEXT"), await roomsOf("PAST")], [["Front room", "Back room"], ["Front room"]]);
  assert.equal((await block("2027-02-02", "2027-02-03", [rooms[1]!.id])).statusCode, 409);
  assert.equal((await block("2027-02-04", "2027-02-05", [rooms[1]!.id])).statusCode, 201);
});

test("a room with its own dates ahead can't be removed", async () => {
  const [front, back] = (await save([FRONT, BACK])).rooms;
  const { reference } = (await block("2027-02-02", "2027-02-03", [back!.id])).json() as { reference: string };
  const { clashes } = await refused([front!], 409, "A room you're removing has dates booked or closed. Move or release them first.");
  assert.deepEqual(clashes!.map((c) => c.reference), [reference]);
  app.setToday("2027-02-03");
  assert.deepEqual((await save([front!])).rooms, []);
});

test("back to one room, the home is only rented whole again", async () => {
  await booking("NEXT", "2027-02-01", "2027-02-04");
  const [front, back, roof] = (await save([FRONT, BACK, ROOF])).rooms;
  assert.deepEqual((await save([roof!, back!])).rooms.map((r) => r.name), ["Roof room", "Back room"]);
  assert.deepEqual(await roomsOf("NEXT"), ["Roof room", "Back room"]);
  assert.deepEqual((await save([back!])).rooms, []);
  assert.deepEqual(await roomsOf("NEXT"), ["Whole home"]);
  assert.equal((await block("2027-02-03", "2027-02-05")).statusCode, 409);
  assert.deepEqual(await app.db.query("SELECT name FROM app.rooms WHERE id = $1", [front!.id]), [{ name: "Front room" }]);
});

test("every room can be replaced just after a hold on the whole home has ended", async () => {
  await save([FRONT, BACK]);
  await app.db.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, contact_name, held_until) SELECT 'ENDED', id, '2027-02-01', '2027-02-04', 0, 'held', 'Meera', clock_timestamp() - interval '1 second' FROM app.stays WHERE slug = 'saltline-house'");
  const { rooms } = await save([{ name: "Attic", sleeps: 2 }, { name: "Garden", sleeps: 2 }]);
  assert.deepEqual(rooms.map((r) => r.name), ["Attic", "Garden"]);
  assert.equal((await block("2027-02-02", "2027-02-03", [rooms[0]!.id])).statusCode, 201);
});

test("rooms can swap names, but not share one", async () => {
  const [front, back] = (await save([FRONT, BACK])).rooms;
  assert.deepEqual((await save([{ ...front!, name: BACK.name }, { ...back!, name: FRONT.name }])).rooms.map((r) => r.id), [front!.id, back!.id]);
  await refused([{ ...front!, name: "Attic" }, { ...back!, name: "ATTIC" }], 400, "Give each room its own name.");
});

test("refuses lists that make no sense, and edits made on an old copy", async () => {
  const saved = await save([FRONT, BACK]);
  await refused([], 400, "A home needs at least one room.");
  await refused([FRONT, { name: " ", sleeps: 1 }], 400, "Add a name.");
  await refused([FRONT, { name: "Attic", sleeps: 0 }], 400, "Say how many each room sleeps.");
  await refused(Array.from({ length: 21 }, (_, i) => ({ name: `Room ${i}`, sleeps: 1 })), 400, "A home can have up to 20 rooms.");
  await refused([saved.rooms[0]!, saved.rooms[0]!], 400, /own name|once/);
  await refused([FRONT, { id: "00000000-0000-4000-8000-000000000000", name: "Attic", sleeps: 1 }], 400, "One of those rooms isn't in use at this home any more.");
  await save([...saved.rooms, ROOF]);
  const res = await put(saved.version, saved.rooms);
  assert.equal(res.statusCode, 409);
  assert.equal((res.json() as { latest: HomeRooms }).latest.rooms.length, 3);
  assert.equal((await app.inject("/api/admin/stays/nowhere/rooms")).statusCode, 404);
  assert.equal((await app.inject({ method: "PUT", url: URL, payload: { version: "x", rooms: [] } })).statusCode, 403);
});

test("when one room is left, what's booked in it becomes the whole home, and can still be changed", async () => {
  const [front] = (await save([FRONT, BACK])).rooms;
  const { reference } = (await block("2027-02-02", "2027-02-04", [front!.id])).json() as { reference: string };
  await save([front!]);
  const entry = (await app.inject(`/api/admin/entries/${reference}`)).json() as { rooms: unknown; version: string };
  assert.equal(entry.rooms, null);
  const res = await app.inject({ method: "PATCH", url: `/api/admin/entries/${reference}`, headers, payload: { version: entry.version, checkIn: "2027-02-02", checkOut: "2027-02-05", reason: "repairs" } });
  assert.equal(res.statusCode, 200, res.body);
});
