import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { ListingCard } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());
const card = async (query = "") => ((await app.inject(`/api/listings?${query}`)).json().listings as ListingCard[]).find((l) => l.slug === "saltline-house")!;
const block = (from: string, to: string) => app.db.query(`
  INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status)
  SELECT gen_random_uuid()::text, id, $1, $2, 0, 'blocked' FROM app.stays WHERE slug = 'saltline-house'`, [from, to]);

test("cards offer the next free weekend at the full price", async () => {
  assert.deepEqual((await card()).offer, { checkIn: "2027-01-08", checkOut: "2027-01-10", nights: 2, nightly: 8400, subtotal: 16800, cleaning: 900, service: 1344, total: 19044 });
  await block("2027-01-10", "2027-01-12"); // starts on check-out day, so it doesn't clash
  assert.equal((await card()).offer.checkIn, "2027-01-08");
  await block("2027-01-09", "2027-01-10");
  assert.equal((await card()).offer.checkIn, "2027-01-15");
});

test("cards offer the searched dates", async () => {
  const { offer } = await card("checkIn=2027-01-10&checkOut=2027-01-13");
  assert.deepEqual([offer.checkIn, offer.checkOut, offer.total], ["2027-01-10", "2027-01-13", 28116]);
});

test("a stay with no free weekend keeps a price without dates", async () => {
  await block("2027-01-05", "2027-03-01");
  const { offer } = await card();
  assert.deepEqual([offer.checkIn, offer.checkOut, offer.total], [null, null, 19044]);
});

test("similar stays have offers", async () => {
  const { similar } = (await app.inject("/api/listings/saltline-house")).json();
  assert.ok(similar.every((l: ListingCard) => l.offer.total > 0));
});

test("similar stays keep the searched dates and suit the party", async () => {
  const similar = async (query: string) => (await app.inject(`/api/listings/saltline-house?${query}`)).json().similar as ListingCard[];
  const dates = "checkIn=2027-02-15&checkOut=2027-02-18";
  const found = await similar(`${dates}&guests=4`);
  assert.equal(found.length, 3);
  assert.ok(found.every((l) => l.guests >= 4 && l.offer.checkIn === "2027-02-15" && l.offer.checkOut === "2027-02-18" && l.offer.nights === 3));

  await app.db.query(`
    INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status)
    SELECT 'similar-taken', id, '2027-02-16', '2027-02-17', 0, 'blocked' FROM app.stays WHERE slug = $1`, [found[0]!.slug]);
  assert.ok((await similar(`${dates}&guests=4`)).every((l) => l.slug !== found[0]!.slug));
});

test("dates that can't be booked don't break a stay's page", async () => {
  for (const query of ["checkIn=2020-01-01&checkOut=2020-01-03", "checkIn=2027-02-15&checkOut=2027-06-15", "checkIn=2027-02-15"]) {
    const res = await app.inject(`/api/listings/saltline-house?${query}`);
    assert.equal(res.statusCode, 200, query);
    assert.equal(res.json().similar[0].offer.nights, 2, query);
  }
});
