import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { importSamples } from "../src/samples/import.js";
import { listings } from "../src/samples/stays.js";
import { LANDS } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());

test("sample properties are complete", () => {
  assert.equal(new Set(listings.map((l) => l.slug)).size, listings.length);
  for (const land of LANDS) assert.equal(listings.filter((l) => l.land === land).length, 6, land);
  for (const l of listings) {
    assert.match(l.slug, /^[a-z0-9-]+$/);
    assert.ok(l.price > 0 && l.guests > 0 && l.reviews.length > 0 && l.about.length > 0 && l.amenities.length > 0, l.slug);
    assert.ok(l.reviews.every((r) => r.stars >= 1 && r.stars <= 5), l.slug);
    assert.equal(l.photos.length, 5, l.slug);
    assert.ok(l.photos.every((p) => p.src.startsWith("https://") && p.alt && p.caption), l.slug);
  }
});

test("importing twice adds nothing and keeps edits", async () => {
  await app.db.query("UPDATE app.stays SET price = 9999 WHERE slug = 'saltline-house'");
  assert.deepEqual(await importSamples(app.db, "2027-01-01", { bookings: false }), { stays: 0, bookings: 0 });
  assert.equal((await app.db.query("SELECT price FROM app.stays WHERE slug = 'saltline-house'"))[0]!.price, 9999);
  assert.equal((await app.db.query("SELECT count(*)::int AS n FROM app.stay_photos"))[0]!.n, 180);
});

test("everything imported is marked as a sample and has a map point", async () => {
  assert.deepEqual(await app.db.query("SELECT slug FROM app.stays WHERE NOT is_demo OR lat IS NULL OR lng IS NULL"), []);
  assert.deepEqual(await app.db.query("SELECT id FROM app.reviews WHERE NOT is_demo"), []);
});

test("sample bookings fill each calendar once, and only calendars that are empty", async () => {
  await app.db.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status) SELECT 'REAL-1', id, '2027-05-01', '2027-05-02', 1, 'confirmed' FROM app.stays WHERE slug = 'saltline-house'");
  assert.equal((await importSamples(app.db, "2027-01-01")).bookings, 105);
  assert.equal((await importSamples(app.db, "2027-01-01")).bookings, 0);
  assert.equal((await app.inject("/api/listings/ghat-top-room")).json().booked.length, 3);
  assert.equal((await app.inject("/api/listings/saltline-house")).json().booked.length, 1);
});

test("the samples' history leaves nights that are already taken alone", async () => {
  await app.db.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, is_demo) SELECT 'DEMO-1', id, '2026-12-01', '2026-12-28', 2, 'confirmed', true FROM app.stays WHERE slug = 'saltline-house'");
  await importSamples(app.db, "2027-01-01");
  assert.equal((await app.db.query("SELECT 1 FROM app.bookings WHERE reference = 'DEMO-1' AND status = 'confirmed'")).length, 1);
});

test("six sample homes get rooms, with dates closed and held in them, once", async () => {
  await importSamples(app.db, "2027-01-01");
  const rooms = await app.db.query<{ slug: string; n: number }>(`
    SELECT s.slug, count(*)::int AS n FROM app.rooms r JOIN app.stays s ON s.id = r.stay_id WHERE NOT r.archived GROUP BY s.slug HAVING count(*) > 1 ORDER BY s.slug`);
  assert.deepEqual(rooms, [["blue-door-flat", 2], ["deodar-cottage", 2], ["khejri-courtyard", 2], ["red-gate-haveli", 2], ["sal-forest-lodge", 4], ["saltline-house", 3]].map(([slug, n]) => ({ slug, n })));
  const [made] = await app.db.query(`
    SELECT (count(*) FILTER (WHERE status = 'blocked' AND block_reason IS NOT NULL))::int AS blocks,
      (count(*) FILTER (WHERE status = 'held' AND held_until > now() AND contact_name <> ''))::int AS holds,
      (count(*) FILTER (WHERE status = 'confirmed' AND NOT whole_home AND made_by_owner AND total > 0))::int AS bookings,
      bool_and(is_demo) AS demo, min(check_in)::text > '2027-01-01' AS ahead
    FROM app.bookings WHERE reference LIKE 'SAMPLE-room-%'`);
  assert.deepEqual(made, { blocks: 3, holds: 2, bookings: 2, demo: true, ahead: true });
  const counts = () => app.db.query("SELECT (SELECT count(*)::int FROM app.rooms) AS rooms, (SELECT count(*)::int FROM app.bookings) AS bookings, (SELECT count(*)::int FROM app.booking_rooms) AS uses");
  const before = await counts();
  await importSamples(app.db, "2027-01-01");
  await importSamples(app.db, "2027-01-02");
  assert.deepEqual(await counts(), before);
});

test("a sample booking of the owner's keeps its name and a total of nothing", async () => {
  await importSamples(app.db, "2027-01-01");
  const own = () => app.db.query("SELECT reference, contact_name, profile_id, guests, total FROM app.bookings WHERE is_demo AND made_by_owner AND status = 'confirmed' ORDER BY reference");
  await app.db.query("UPDATE app.bookings SET total = 0 WHERE is_demo AND made_by_owner AND status = 'confirmed'");
  const before = await own();
  assert.equal(before.length, 2);
  await importSamples(app.db, "2027-01-01");
  assert.deepEqual(await own(), before);
});

test("a home with a real booking gets no sample rooms or dates", async () => {
  await app.db.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status) SELECT 'REAL-1', id, '2027-05-01', '2027-05-02', 1, 'confirmed' FROM app.stays WHERE slug = 'saltline-house'");
  await importSamples(app.db, "2027-01-01");
  assert.deepEqual(await app.db.query("SELECT r.name FROM app.rooms r JOIN app.stays s ON s.id = r.stay_id WHERE s.slug = 'saltline-house'"), [{ name: "Whole home" }]);
  assert.equal((await app.db.query("SELECT 1 FROM app.bookings b JOIN app.stays s ON s.id = b.stay_id WHERE s.slug = 'saltline-house'")).length, 1);
});
