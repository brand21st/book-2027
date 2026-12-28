import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { ListingCard, MyBooking } from "../src/types.js";
import { startApp, type Cookies, type TestApp } from "./helpers.js";

let app: TestApp;
let guest: Cookies;
beforeEach(async () => { app = await startApp(); guest = await app.signUp("guest@example.com"); });
afterEach(() => app.close());

const stay = { listing: "saltline-house", checkIn: "2027-01-10", checkOut: "2027-01-13", guests: 2 };
const book = (over: object = {}, cookies = guest) => app.inject({ method: "POST", url: "/api/bookings", cookies, payload: { ...stay, ...over } });
const list = async (query: string) => (await app.inject(`/api/listings?${query}`)).json().listings as ListingCard[];
const mine = async (cookies: Cookies) => (await app.inject({ url: "/api/bookings", cookies })).json().bookings as MyBooking[];
const cancel = (reference: string, cookies = guest) => app.inject({ method: "POST", url: `/api/bookings/${reference}/cancel`, cookies });

test("booking blocks its nights but not the days either side", async () => {
  const first = await book();
  assert.equal(first.statusCode, 201);
  assert.equal(first.json().total, 28116);
  assert.equal(first.json().email, undefined);
  assert.equal((await book({ checkIn: "2027-01-12", checkOut: "2027-01-15" })).statusCode, 409);
  assert.equal((await book({ checkIn: "2027-01-13", checkOut: "2027-01-15" })).statusCode, 201);
  assert.equal((await book({ checkIn: "2027-01-08", checkOut: "2027-01-10" })).statusCode, 201);
  assert.ok(!(await list("checkIn=2027-01-11&checkOut=2027-01-12")).some((l) => l.slug === stay.listing));
  assert.equal((await app.inject("/api/listings/saltline-house")).json().booked.length, 3);
});

test("rejects invalid bookings", async () => {
  for (const over of [{ guests: 7 }, { guests: 0 }, { checkIn: "2026-12-30" }, { checkOut: "2027-01-10" }, { checkOut: "2027-03-10" }, { checkIn: "2027-02-30" }])
    assert.equal((await book(over)).statusCode, 400, JSON.stringify(over));
});

test("booking features need a login", async () => {
  const none = {};
  assert.equal((await book({}, none)).statusCode, 401);
  assert.equal((await app.inject("/api/bookings")).statusCode, 401);
  assert.equal((await cancel("OT-1", none)).statusCode, 401);
});

test("cancelling frees the nights", async () => {
  const { reference } = (await book()).json();
  assert.deepEqual((await mine(guest)).map((b) => [b.reference, b.status, b.listing.name, b.nights]), [[reference, "upcoming", "Saltline House", 3]]);
  assert.equal((await cancel(reference)).json().status, "cancelled");
  assert.equal((await cancel(reference)).statusCode, 409);
  assert.equal((await app.inject("/api/listings/saltline-house")).json().booked.length, 0);
  assert.equal((await book()).statusCode, 201);
});

test("guests can't see or cancel each other's bookings", async () => {
  const other = await app.signUp("other@example.com");
  const { reference } = (await book()).json();
  assert.equal((await mine(other)).length, 0);
  assert.equal((await cancel(reference, other)).statusCode, 404);
  assert.equal((await mine(guest))[0]!.status, "upcoming");
});

test("a stay that has started can't be cancelled", async () => {
  const { reference } = (await book()).json();
  app.setToday("2027-01-10");
  assert.equal((await cancel(reference)).statusCode, 409);
  assert.equal((await mine(guest))[0]!.status, "current");
  app.setToday("2027-01-13");
  assert.equal((await mine(guest))[0]!.status, "past");
});

test("simultaneous bookings: exactly one wins", async () => {
  const codes = (await Promise.all(Array.from({ length: 8 }, () => book()))).map((r) => r.statusCode).sort();
  assert.deepEqual(codes, [201, 409, 409, 409, 409, 409, 409, 409]);
});

test("a hidden stay still shows in the guest's own bookings", async () => {
  await book();
  await app.db.query("UPDATE app.stays SET status = 'hidden' WHERE slug = 'saltline-house'");
  const [booking] = await mine(guest);
  assert.equal(booking!.listing.name, "Saltline House");
  assert.match(booking!.listing.cover.src, /^https:/);
  assert.equal((await book({ checkIn: "2027-02-01", checkOut: "2027-02-03" })).statusCode, 404);
});

test("a price change doesn't alter an existing booking", async () => {
  await book();
  await app.db.query("UPDATE app.stays SET price = 1 WHERE slug = 'saltline-house'");
  assert.equal((await mine(guest))[0]!.total, 28116);
  assert.deepEqual(await app.db.query("SELECT nightly, subtotal, cleaning, service, total FROM app.bookings"), [{ nightly: 8400, subtotal: 25200, cleaning: 900, service: 2016, total: 28116 }]);
});

test("owner-blocked nights can't be booked", async () => {
  await app.db.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status) SELECT 'BLOCK-1', id, '2027-01-11', '2027-01-12', 0, 'blocked' FROM app.stays WHERE slug = 'saltline-house'");
  assert.equal((await book()).statusCode, 409);
});
