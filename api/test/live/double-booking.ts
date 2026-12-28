import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { BookingsStore } from "../../src/bookings.store.js";
import { isOverlap, openPg } from "../../src/db.js";
import "../../src/env.js";

// Needs a real Postgres server: 10 guests on separate connections go for the same nights at once.
// It adds one hidden stay and one guest of its own, and removes exactly those afterwards.
const GUESTS = 10; // Supabase's session pooler allows about 15 connections on small plans.
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is missing. See api/.env.example.");

const main = openPg(url);
const connections = Array.from({ length: GUESTS }, () => openPg(url));
const tag = `race-check-${randomUUID()}`;
let stayId: string | undefined;
let userId: string | undefined;
try {
  [{ id: stayId }] = await main.query<{ id: string }>(`
    INSERT INTO app.stays (slug, name, place, state, land, kind, price, cleaning, guests, bedrooms, beds, baths,
      arrival_from, arrival_time, summary, about, amenities, rules, host_name, host_since, host_note, status)
    VALUES ($1, 'Race check', 'x', 'x', 'city', 'x', 1, 0, 2, 1, 1, 1, 'x', 'x', 'x', '{}', '{}', '{}', 'x', 2020, 'x', 'hidden') RETURNING id`, [tag]) as [{ id: string }];
  const email = `${tag}@example.com`;
  [{ id: userId }] = await main.query<{ id: string }>("INSERT INTO app.profiles (name, email) VALUES ('Race check', $1) RETURNING id", [email]) as [{ id: string }];
  await Promise.all(connections.map((c) => c.query("SELECT 1"))); // connect first, so the bookings really do start together

  /** The owner blocking the same nights, in the order the admin API does it. */
  const block = (c: (typeof connections)[number], n: number, checkIn: string, checkOut: string) => c.tx(async (t) => {
    await t.query("SELECT 1 FROM app.stays WHERE id = $1 FOR NO KEY UPDATE", [stayId]);
    await t.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status, block_reason) VALUES ($1, $2, $3, $4, 0, 'blocked', 'other')", [`${tag}-${checkIn}-${n}`, stayId, checkIn, checkOut]);
    return true;
  }).catch((error) => { if (isOverlap(error)) return null; throw error; });

  for (let round = 1; round <= 5; round++) {
    const quote = { checkIn: `2030-0${round}-10`, checkOut: `2030-0${round}-13`, nights: 3, nightly: 1, subtotal: 3, cleaning: 0, service: 0, total: 3 };
    const mixed = round > 3; // Every other connection is the owner, blocking the same nights.
    const started = performance.now();
    const results = await Promise.all(connections.map((c, i) => mixed && i % 2 ? block(c, i, quote.checkIn, quote.checkOut)
      : new BookingsStore(c).book({ stayId: stayId!, slug: tag, guests: 1, user: { id: userId!, name: "Race check", email }, quote })));
    assert.equal(results.filter(Boolean).length, 1);
    console.log(`Round ${round}${mixed ? ", guests against blocks" : ""}: 1 of ${GUESTS} got the nights, ${GUESTS - 1} were told they're taken, ${Math.round(performance.now() - started)} ms`);
  }
} finally {
  if (stayId) {
    await main.query("DELETE FROM app.bookings WHERE stay_id = $1", [stayId]);
    await main.query("DELETE FROM app.stays WHERE id = $1", [stayId]);
  }
  if (userId) await main.query("DELETE FROM app.profiles WHERE id = $1", [userId]);
  await Promise.all([main, ...connections].map((c) => c.close()));
}
