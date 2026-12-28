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
