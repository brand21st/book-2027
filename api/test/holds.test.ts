import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { BookingsStore } from "../src/bookings.store.js";
import { addDays, todayInIndia } from "../src/dates.js";
import type { ListingDetail, ListingsResponse } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
let from: string;
let to: string;
beforeEach(async () => {
  app = await startApp();
  // Holds end by the real clock, so these tests live in the real today.
  app.setToday(todayInIndia());
  [from, to] = [addDays(todayInIndia(), 40), addDays(todayInIndia(), 42)];
});
afterEach(() => app.close());

const hold = (minutes: number | null) => app.db.query(`
  INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, held_until)
  SELECT 'HOLD', id, $1, $2, 0, 'held', clock_timestamp() + make_interval(mins => $3) FROM app.stays WHERE slug = 'saltline-house'`, [from, to, minutes]);
/** What a guest meets on those nights. */
async function seen() {
  const range = `checkIn=${from}&checkOut=${to}`;
  const page = (await app.inject("/api/listings/saltline-house")).json() as ListingDetail;
  const search = (await app.inject(`/api/listings?${range}`)).json() as ListingsResponse;
  const cookies = await app.signUp("guest@example.com");
  const booking = await app.inject({ method: "POST", url: "/api/bookings", cookies, payload: { listing: "saltline-house", checkIn: from, checkOut: to, guests: 2 } });
  return { crossedOut: page.booked.length, found: search.listings.some((l) => l.slug === "saltline-house"), booking: booking.statusCode };
}

test("a running hold closes its nights to guests", async () => {
  await hold(60);
  assert.deepEqual(await seen(), { crossedOut: 1, found: false, booking: 409 });
});

test("a hold without an end time closes its nights too", async () => {
  await hold(null);
  assert.deepEqual(await seen(), { crossedOut: 1, found: false, booking: 409 });
});

test("a finished hold is free at once, before anything has tidied it up", async () => {
  await hold(-1);
  assert.deepEqual(await seen(), { crossedOut: 0, found: true, booking: 201 });
});

test("tidying up marks finished holds once, and leaves running ones", async () => {
  await hold(-1);
  const store = new BookingsStore(app.db);
  assert.equal(await store.expireHolds(), 1);
  assert.equal(await store.expireHolds(), 0);
  assert.deepEqual(await app.db.query("SELECT status FROM app.bookings"), [{ status: "expired" }]);
  await app.db.query("UPDATE app.bookings SET status = 'held', held_until = clock_timestamp() + interval '1 hour'");
  assert.equal(await store.expireHolds(), 0);
});
