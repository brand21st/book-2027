import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { buildApp } from "../src/app.js";
import { addDays, endOfHold, todayInIndia } from "../src/dates.js";
import type { Clash, EntryDetail, MyBooking } from "../src/types.js";
import { startApp, type Cookies, type TestApp } from "./helpers.js";

let app: TestApp;
let today: string;
let guest: Cookies;
beforeEach(async () => {
  app = await startApp();
  // Holds end by the real clock, so these tests live in the real today.
  today = todayInIndia();
  app.setToday(today);
  guest = await app.signUp("guest@example.com");
});
afterEach(() => app.close());

const OWNER = { "x-otla-admin": "1" };
const day = (n: number) => addDays(today, n);
const nights = (first: number, leave: number) => ({ checkIn: day(first), checkOut: day(leave) });
type Body = Record<string, unknown>;
const send = (method: "POST" | "PATCH", path: string, payload: Body) => app.inject({ method, url: `/api/admin/${path}`, headers: OWNER, payload });
const made = async (path: string, payload: Body) => {
  const res = await send("POST", path, { stay: "saltline-house", ...payload });
  assert.equal(res.statusCode, 201, res.body);
  return res.json() as EntryDetail;
};
const block = (first: number, leave: number, more: Body = {}) => made("blocks", { ...nights(first, leave), reason: "repairs", ...more });
const hold = (first: number, leave: number, more: Body = {}) => made("holds", { ...nights(first, leave), name: "Meera Nair", ...more });
const book = (first: number, leave: number) =>
  app.inject({ method: "POST", url: "/api/bookings", cookies: guest, payload: { listing: "saltline-house", ...nights(first, leave), guests: 2 } });
const read = async (reference: string) => (await app.inject(`/api/admin/entries/${reference}`)).json() as EntryDetail;
/** Splits the home into rooms and gives back their ids. */
async function splitHome(slug = "saltline-house") {
  await app.db.query("UPDATE app.rooms r SET name = 'Front room' FROM app.stays s WHERE s.id = r.stay_id AND s.slug = $1", [slug]);
  await app.db.query("INSERT INTO app.rooms (stay_id, name, sleeps, position) SELECT id, n, 2, 1 FROM app.stays, unnest(ARRAY['Back room', 'Roof room']) AS n WHERE slug = $1", [slug]);
  const rows = await app.db.query<{ id: string; name: string }>("SELECT r.id, r.name FROM app.rooms r JOIN app.stays s ON s.id = r.stay_id WHERE s.slug = $1", [slug]);
  const id = (name: string) => rows.find((r) => r.name === name)!.id;
  return { front: id("Front room"), back: id("Back room"), roof: id("Roof room") };
}
/** A refusal, with its message. */
async function refused(res: Awaited<ReturnType<typeof send>>, status: number, message: RegExp | string) {
  const body = res.json() as { error: string; clashes?: Clash[]; latest?: EntryDetail };
  assert.equal(res.statusCode, status, res.body);
  if (typeof message === "string") assert.equal(body.error, message);
  else assert.match(body.error, message);
  return body;
}
const endNow = (reference: string) => app.db.query("UPDATE app.bookings SET held_until = clock_timestamp() - interval '1 second' WHERE reference = $1", [reference]);

test("changes only come from the owner's panel on this computer", async () => {
  const payload = { stay: "saltline-house", ...nights(10, 12), reason: "repairs" };
  const from = (headers: Record<string, string>, remoteAddress?: string) =>
    app.inject({ method: "POST", url: "/api/admin/blocks", headers, payload, ...(remoteAddress && { remoteAddress }) });
  assert.equal((await from({})).statusCode, 403);
  assert.equal((await from({ ...OWNER, origin: "https://evil.example" })).statusCode, 403);
  assert.equal((await from({ ...OWNER, origin: "http://localhost:3100" })).statusCode, 403);
  assert.equal((await from({ ...OWNER, "x-forwarded-for": "127.0.0.1" })).statusCode, 403);
  assert.equal((await from({ ...OWNER, host: "evil.example" })).statusCode, 403);
  assert.equal((await from(OWNER, "192.168.1.20")).statusCode, 403);
  const live = await buildApp(app.db, { secure: true, admin: true });
  assert.equal((await live.inject({ method: "POST", url: "/api/admin/blocks", headers: OWNER, payload })).statusCode, 404);
  await live.close();
  assert.equal((await from(OWNER)).statusCode, 201);
});

test("a blocked night is closed to guests at once, and open again when released", async () => {
  const { reference, version, kind } = await block(10, 12, { note: "Roof leak" });
  assert.equal(kind, "block");
  assert.equal((await book(11, 13)).statusCode, 409);
  const page = (await app.inject("/api/listings/saltline-house")).body;
  assert.ok(page.includes(day(10)) && !/repairs|Roof leak|block/i.test(page));
  assert.equal((await send("POST", `entries/${reference}/release`, { version })).statusCode, 201);
  assert.equal((await book(11, 13)).statusCode, 201);
});

test("one blocked room closes the whole home, but not the other rooms", async () => {
  const { front, back } = await splitHome();
  const entry = await block(10, 12, { rooms: [front] });
  assert.deepEqual(entry.rooms, [{ id: front, name: "Front room", sleeps: 6 }]);
  assert.equal((await book(11, 13)).statusCode, 409);
  await block(10, 12, { rooms: [back] });
});

test("nights someone has are never overwritten, and the answer says who has them", async () => {
  const { reference } = (await book(10, 13)).json() as { reference: string };
  const { clashes } = await refused(await send("POST", "blocks", { stay: "saltline-house", ...nights(12, 15), reason: "other" }), 409, "Some of those nights are taken.");
  assert.deepEqual(clashes, [{ reference, kind: "guest", guest: "Test Guest", ...nights(10, 13), rooms: null, reason: null }]);
  const look = async (query: string) => ((await app.inject(`/api/admin/clashes?stay=saltline-house&${query}`)).json() as { clashes: Clash[] }).clashes.map((c) => c.reference);
  assert.deepEqual(await look(`checkIn=${day(12)}&checkOut=${day(14)}`), [reference]);
  assert.deepEqual(await look(`checkIn=${day(12)}&checkOut=${day(14)}&except=${reference}`), []);
  assert.deepEqual(await look(`checkIn=${day(13)}&checkOut=${day(14)}`), []);
});

test("an entry can move over its own old nights, but not onto someone else's", async () => {
  const { front, back } = await splitHome();
  const mine = await block(10, 14, { rooms: [front] });
  const moved = await send("PATCH", `entries/${mine.reference}`, { version: mine.version, ...nights(11, 15), rooms: [front], reason: "own_use", note: "Family" });
  assert.equal(moved.statusCode, 200, moved.body);
  const now = moved.json() as EntryDetail;
  assert.deepEqual([now.checkIn, now.reason, now.note], [day(11), "own_use", "Family"]);

  await block(20, 22, { rooms: [front] });
  const { clashes } = await refused(await send("PATCH", `entries/${mine.reference}`, { version: now.version, ...nights(19, 21), reason: "own_use" }), 409, /taken/);
  assert.equal(clashes!.length, 1);
  assert.deepEqual(await read(mine.reference), now);

  // Only the old room is taken on the new nights.
  const both = await send("PATCH", `entries/${mine.reference}`, { version: now.version, ...nights(20, 22), rooms: [back], reason: "own_use" });
  assert.deepEqual((both.json() as EntryDetail).rooms!.map((x) => x.name), ["Back room"]);
});

test("an edit made in another tab isn't lost", async () => {
  const old = await block(10, 12);
  const edit = (version: string, note: string) => send("PATCH", `entries/${old.reference}`, { version, ...nights(10, 12), reason: "repairs", note });
  assert.equal((await edit(old.version, "First")).statusCode, 200);
  const { latest } = await refused(await edit(old.version, "Second"), 409, "This was changed after you opened it.");
  assert.equal(latest!.note, "First");
  await refused(await send("POST", `entries/${old.reference}/release`, { version: old.version }), 409, /changed after/);
});

test("bookings made by guests can't be changed", async () => {
  const { reference } = (await book(10, 13)).json() as { reference: string };
  const { version } = await read(reference);
  const NO = "Bookings made by guests can't be changed here yet.";
  await refused(await send("PATCH", `entries/${reference}`, { version, ...nights(10, 12), name: "X", guests: 1, total: 1 }), 403, NO);
  await refused(await send("POST", `entries/${reference}/release`, { version }), 403, NO);
  await refused(await send("POST", `entries/${reference}/confirm`, { version, guests: 1, total: 1 }), 403, NO);
  await refused(await send("POST", "entries/NOPE/release", { version }), 404, /no entry/i);
});

test("dates follow the rules", async () => {
  const add = (path: string, body: Body) => send("POST", path, { stay: "saltline-house", reason: "other", name: "Meera", ...body });
  await refused(await add("blocks", nights(-1, 2)), 400, "The first night can't be before today.");
  await refused(await add("blocks", nights(5, 5)), 400, "The leaving day must be after the first night.");
  await refused(await add("blocks", nights(5, 371)), 400, "Dates can be blocked for up to 365 nights.");
  await refused(await add("holds", nights(5, 36)), 400, "Dates can be held for up to 30 nights.");
  await refused(await add("blocks", nights(720, 731)), 400, "Pick a leaving day within the next two years.");
  await refused(await add("blocks", { checkIn: "2027-02-30", checkOut: "2027-03-02" }), 400, /date/);
  assert.equal((await add("blocks", nights(720, 730))).statusCode, 201);
  assert.equal((await add("blocks", nights(5, 370))).statusCode, 201);
});

test("an entry under way keeps its first night, and new ones can't start before it", async () => {
  const mine = await block(0, 5);
  app.setToday(day(1)); // The page was left open past midnight.
  await refused(await send("POST", "blocks", { stay: "the-net-loft", ...nights(0, 3), reason: "other" }), 400, "The first night can't be before today.");
  const edit = (first: number, leave: number, version = mine.version) => send("PATCH", `entries/${mine.reference}`, { version, ...nights(first, leave), reason: "repairs" });
  const longer = await edit(0, 6);
  assert.equal(longer.statusCode, 200, longer.body);
  app.setToday(day(3));
  const { version } = longer.json() as EntryDetail;
  await refused(await edit(0, 2, version), 400, "The leaving day can't be before today.");
  await refused(await edit(1, 6, version), 400, "The first night can't be before today.");
  app.setToday(day(6));
  await refused(await edit(0, 7, version), 409, "These dates are over, so they can't be changed.");
});

test("a reason or a name is needed, and the rooms have to be this home's", async () => {
  const add = (path: string, body: Body, stay = "saltline-house") => send("POST", path, { stay, ...nights(5, 7), ...body });
  await refused(await add("blocks", {}), 400, "Choose a reason.");
  await refused(await add("blocks", { reason: "holiday" }), 400, "Choose a reason.");
  await refused(await add("holds", { name: "  " }), 400, "Add a name.");
  await refused(await add("blocks", { reason: "other" }, "nowhere"), 404, "There's no home with that address.");
  const [{ id: only }] = await app.db.query<{ id: string }>("SELECT r.id FROM app.rooms r JOIN app.stays s ON s.id = r.stay_id WHERE s.slug = 'the-net-loft'") as [{ id: string }];
  await refused(await add("blocks", { reason: "other", rooms: [only] }, "the-net-loft"), 400, "This home is only rented whole.");
  const { front, roof } = await splitHome();
  await app.db.query("UPDATE app.rooms SET archived = true WHERE id = $1", [roof]);
  const NOT_HERE = "One of those rooms isn't in use at this home any more.";
  await refused(await add("blocks", { reason: "other", rooms: [front, only] }), 400, NOT_HERE);
  await refused(await add("blocks", { reason: "other", rooms: [roof] }), 400, NOT_HERE);
  await refused(await add("blocks", { reason: "other", rooms: [] }), 400, "Choose at least one room.");
});

test("a hold ends when asked, and never after its first night's day", () => {
  const now = new Date("2027-01-01T10:00:00Z");
  const end = (first: string, until?: string) => endOfHold(first, until, now).toISOString();
  assert.equal(end("2027-01-10"), "2027-01-02T10:00:00.000Z");
  assert.equal(end("2027-01-10", "2027-01-04T18:30"), "2027-01-04T13:00:00.000Z");
  assert.equal(end("2027-01-01"), "2027-01-01T18:30:00.000Z");
  assert.equal(end("2027-01-03", "2027-01-09T12:00"), "2027-01-03T18:30:00.000Z");
});

test("a hold says who it's for and when it ends, and can be extended", async () => {
  const entry = await hold(2, 4, { phone: "+91 90000 00000", until: `${day(9)}T12:00` });
  assert.deepEqual([entry.kind, entry.state, entry.guest, entry.phone, entry.until, entry.rooms], ["hold", "held", "Meera Nair", "+91 90000 00000", `${day(3)}T00:00`, null]);
  const edit = (version: string, more: Body) => send("PATCH", `entries/${entry.reference}`, { version, ...nights(5, 7), name: "Meera N", ...more });
  const kept = (await edit(entry.version, {})).json() as EntryDetail;
  assert.deepEqual([kept.until, kept.guest, kept.phone], [`${day(3)}T00:00`, "Meera N", null]);
  const later = (await edit(kept.version, { until: `${day(4)}T09:15` })).json() as EntryDetail;
  assert.equal(later.until, `${day(4)}T09:15`);
  await refused(await edit(later.version, { until: `${day(-1)}T09:15` }), 400, "Pick an end time that's still to come.");
  await refused(await edit(later.version, { until: "soon" }), 400, "Pick an end time.");
});

test("a hold that ran out while its form was open says so and changes nothing", async () => {
  const entry = await hold(10, 12);
  await endNow(entry.reference);
  const { version } = await read(entry.reference);
  const ENDED = "This hold has ended. Make a new one.";
  await refused(await send("PATCH", `entries/${entry.reference}`, { version, ...nights(10, 13), name: "Meera" }), 409, ENDED);
  await refused(await send("POST", `entries/${entry.reference}/release`, { version }), 409, ENDED);
  await refused(await send("POST", `entries/${entry.reference}/confirm`, { version, guests: 2, total: 100 }), 409, ENDED);
  assert.equal((await book(10, 12)).statusCode, 201);
});

const confirm = (entry: EntryDetail, body: Body) => send("POST", `entries/${entry.reference}/confirm`, { version: entry.version, ...body });

test("a hold becomes the owner's booking at the price agreed", async () => {
  const { front } = await splitHome();
  const room = await hold(10, 13, { rooms: [front] });
  assert.equal(room.usualTotal, null);
  const res = await confirm(room, { guests: 2, total: 10_000 });
  assert.equal(res.statusCode, 201, res.body);
  const own = res.json() as EntryDetail;
  assert.deepEqual([own.kind, own.state, own.guest, own.guests, own.total, own.until, own.rooms!.length], ["own", "upcoming", "Meera Nair", 2, 10_000, null, 1]);
  assert.deepEqual(await app.db.query("SELECT status, nightly, subtotal, cleaning, service, made_by_owner FROM app.bookings"),
    [{ status: "confirmed", nightly: 3333, subtotal: 10_000, cleaning: 0, service: 0, made_by_owner: true }]);
  const home = await hold(20, 22);
  assert.equal(home.usualTotal, 8400 * 2 + 900);
  assert.equal((await confirm(home, { guests: 4, total: 0 })).statusCode, 201);
  assert.deepEqual((await app.inject({ url: "/api/bookings", cookies: guest })).json() as { bookings: MyBooking[] }, { bookings: [] });
});

test("only a hold can become a booking, with real numbers", async () => {
  const held = await hold(10, 13);
  await refused(await confirm(held, { guests: 0, total: 100 }), 400, "Add the number of guests.");
  for (const total of [-1, 10.5, "x", undefined]) await refused(await confirm(held, { guests: 1, total }), 400, "Add the total price in whole rupees.");
  await refused(await confirm(await block(20, 22), { guests: 1, total: 1 }), 409, "Only a hold can become a booking.");
});

test("the owner can change and cancel their own booking", async () => {
  const { back } = await splitHome();
  const own = (await confirm(await hold(10, 13), { guests: 2, total: 9000 })).json() as EntryDetail;
  const body = { ...nights(10, 12), rooms: [back], name: "Meera N", phone: "123", note: "Cash", guests: 3, total: 7001 };
  const edited = await send("PATCH", `entries/${own.reference}`, { version: own.version, ...body });
  assert.equal(edited.statusCode, 200, edited.body);
  const now = edited.json() as EntryDetail;
  assert.deepEqual([now.kind, now.guests, now.total, now.guest, now.phone, now.note, now.rooms!.length], ["own", 3, 7001, "Meera N", "123", "Cash", 1]);
  assert.deepEqual(await app.db.query("SELECT nightly, subtotal, total FROM app.bookings"), [{ nightly: 3501, subtotal: 7001, total: 7001 }]);
  await refused(await send("PATCH", `entries/${own.reference}`, { version: now.version, ...body, total: undefined }), 400, "Add the total price in whole rupees.");
  assert.equal((await book(10, 12)).statusCode, 409);
  const gone = await send("POST", `entries/${own.reference}/release`, { version: now.version });
  assert.equal((gone.json() as EntryDetail).state, "cancelled");
  assert.equal((await app.db.query("SELECT 1 FROM app.bookings WHERE status = 'cancelled' AND cancelled_at IS NOT NULL")).length, 1);
  assert.equal((await book(10, 12)).statusCode, 201);
});

test("the owner's booking can't be cancelled once it has started", async () => {
  const own = (await confirm(await hold(2, 5), { guests: 2, total: 9000 })).json() as EntryDetail;
  app.setToday(day(2));
  await refused(await send("POST", `entries/${own.reference}/release`, { version: own.version }), 409, "This stay has started. Bring the leaving day forward instead.");
  const shorter = await send("PATCH", `entries/${own.reference}`, { version: own.version, ...nights(2, 3), name: "Meera", guests: 2, total: 4000 });
  assert.equal(shorter.statusCode, 200, shorter.body);
});
