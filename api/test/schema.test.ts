import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { isOverlap, isUnreachable, openLocal, openPg, type LocalDb } from "../src/db.js";

let template: LocalDb;
let db: LocalDb;
let stayId: string;
let otherStayId: string;

const addStay = async (to: LocalDb, slug: string) => (await to.query<{ id: string }>(`
  INSERT INTO app.stays (slug, name, place, state, land, kind, price, cleaning, guests, bedrooms, beds, baths,
    arrival_from, arrival_time, summary, about, amenities, rules, host_name, host_since, host_note)
  VALUES ($1, 'A stay', 'Agonda', 'Goa', 'coast', 'Studio', 1000, 0, 2, 1, 1, 1, 'Station', '5 min', 'Short', '{}', '{}', '{}', 'Asha', 2020, 'Hello')
  RETURNING id`, [slug]))[0]!.id;

before(async () => {
  template = await openLocal();
  stayId = await addStay(template, "first");
  otherStayId = await addStay(template, "second");
});
beforeEach(async () => { db = await template.clone(); });
afterEach(() => db.close());
after(() => template.close());

const add = (from: string, to: string, status = "confirmed", id = stayId) => db.query(
  "INSERT INTO app.bookings (reference, stay_id, check_in, check_out, status, guests) VALUES (gen_random_uuid()::text, $1, $2, $3, $4, 2)", [id, from, to, status]);

test("overlapping nights are refused, neighbours are not", async () => {
  await add("2027-01-10", "2027-01-13");
  await assert.rejects(add("2027-01-12", "2027-01-15"), isOverlap);
  await add("2027-01-13", "2027-01-15");
  await add("2027-01-08", "2027-01-10");
  await add("2027-01-10", "2027-01-13", "confirmed", otherStayId);
});

test("held and blocked nights count as taken; cancelled and expired don't", async () => {
  await add("2027-02-01", "2027-02-03", "held");
  await assert.rejects(add("2027-02-02", "2027-02-04", "blocked"), isOverlap);
  await add("2027-03-01", "2027-03-03", "cancelled");
  await add("2027-03-01", "2027-03-03", "expired");
  await add("2027-03-01", "2027-03-03");
});

test("every app table has row-level security", async () => {
  assert.ok((await db.query("SELECT 1 FROM pg_class WHERE relnamespace = 'app'::regnamespace AND relkind = 'r'")).length >= 9);
  assert.deepEqual(await db.query("SELECT relname FROM pg_class WHERE relnamespace = 'app'::regnamespace AND relkind = 'r' AND NOT relrowsecurity"), []);
});

test("a failed transaction leaves nothing behind", async () => {
  await assert.rejects(db.tx(async (t) => {
    await t.query("INSERT INTO app.landing_rows (id, title, position, kind) VALUES ('x', 'X', 99, 'filter')");
    throw new Error("stop");
  }), /stop/);
  assert.equal((await db.query("SELECT 1 FROM app.landing_rows WHERE id = 'x'")).length, 0);
});

test("an unreachable database is recognised", async () => {
  const dead = openPg("postgresql://u:p@127.0.0.1:1/x");
  await assert.rejects(dead.query("SELECT 1"), isUnreachable);
  await dead.close();
  assert.equal(isUnreachable(new Error("a plain bug")), false);
});
