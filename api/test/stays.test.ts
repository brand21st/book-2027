import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { buildApp } from "../src/app.js";
import { openPg } from "../src/db.js";
import { listings } from "../src/samples/stays.js";
import type { ListingCard } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());
const list = async (query: string) => (await app.inject(`/api/listings?${query}`)).json().listings as ListingCard[];

test("lists and filters stays", async () => {
  assert.equal((await list("")).length, listings.length);
  assert.ok((await list("")).every((l) => Array.isArray(l.photos) && l.photos.length > 0 && Array.isArray(l.amenities)));
  assert.ok((await list("land=hills")).every((l) => l.land === "hills"));
  assert.ok((await list("guests=6")).every((l) => l.guests >= 6));
  const prices = async (sort: string) => (await list(`sort=${sort}`)).map((l) => l.offer.total);
  const rising = await prices("price-low");
  assert.deepEqual(rising, [...rising].sort((a, b) => a - b));
  assert.deepEqual(await prices("price-high"), rising.toReversed());
});

test("rejects bad filters", async () => {
  for (const q of ["land=moon", "guests=0", "checkIn=2027-02-01", "checkIn=2027-02-05&checkOut=2027-02-01", "checkIn=nope&checkOut=2027-02-01"])
    assert.equal((await app.inject(`/api/listings?${q}`)).statusCode, 400, q);
});

test("unknown stay is a 404", async () => {
  assert.equal((await app.inject("/api/listings/nowhere")).statusCode, 404);
});

test("quotes the price", async () => {
  const q = (await app.inject("/api/listings/saltline-house/quote?checkIn=2027-01-10&checkOut=2027-01-13")).json();
  assert.deepEqual([q.nights, q.subtotal, q.cleaning, q.service, q.total], [3, 25200, 900, 2016, 28116]);
});

test("a stay page says everything the sample does, and keeps database ids private", async () => {
  const sample = listings[0]!;
  const page = (await app.inject(`/api/listings/${sample.slug}`)).json();
  for (const key of Object.keys(sample) as (keyof typeof sample)[]) assert.deepEqual(page[key], sample[key], key);
  assert.deepEqual(page.map, { lat: 15.041, lng: 73.988 });
  assert.equal(page.id, undefined);
  assert.equal(page.similar.length, 3);
  assert.deepEqual((await list("")).map((l) => l.slug), listings.map((l) => l.slug));
});

test("places are counted from live stays", async () => {
  await app.db.query("UPDATE app.stays SET status = 'hidden' WHERE land = 'coast'");
  const { lands } = (await app.inject("/api/places")).json();
  assert.deepEqual([lands.coast, lands.hills], [0, 6]);
});

test("draft and hidden stays are invisible", async () => {
  for (const status of ["draft", "hidden"]) {
    await app.db.query("UPDATE app.stays SET status = $1 WHERE slug = 'saltline-house'", [status]);
    assert.ok(!(await list("")).some((l) => l.slug === "saltline-house"));
    assert.equal((await app.inject("/api/listings/saltline-house")).statusCode, 404);
    assert.equal((await app.inject("/api/listings/saltline-house/quote?checkIn=2027-01-10&checkOut=2027-01-13")).statusCode, 404);
  }
});

test("a stay without visible reviews has no rating and sorts last by rating", async () => {
  await app.db.query("UPDATE app.reviews SET visible = false WHERE stay_id = (SELECT id FROM app.stays WHERE slug = 'saltline-house')");
  const last = (await list("sort=rating")).at(-1)!;
  assert.deepEqual([last.slug, last.rating, last.reviewCount], ["saltline-house", null, 0]);
});

test("an unreachable database gives a clear message, and the API stays up", async () => {
  const dead = openPg("postgresql://u:p@127.0.0.1:1/x");
  const broken = await buildApp(dead);
  const res = await broken.inject("/api/listings");
  assert.deepEqual([res.statusCode, res.json()], [503, { error: "We can't reach the booking service right now. Please try again in a minute." }]);
  assert.equal((await broken.inject("/api/health")).statusCode, 200);
  await broken.close();
  await dead.close();
});
