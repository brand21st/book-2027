import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { buildApp } from "../src/app.js";
import { importSamples } from "../src/samples/import.js";
import type { AdminBookingDetail, AdminBookingPage, Calendar, Dashboard } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());

const add = (slug: string, reference: string, checkIn: string, checkOut: string, { total = 1000, guests = 2, status = "confirmed", name = "Asha Pillai" } = {}) =>
  app.db.query(`
    WITH who AS (INSERT INTO app.profiles (name, email) VALUES ($7, lower($2) || '@example.com') RETURNING id)
    INSERT INTO app.bookings (reference, stay_id, profile_id, check_in, check_out, guests, status, total)
    SELECT $2, s.id, who.id, $3, $4, $5, $6, $8 FROM app.stays s, who WHERE s.slug = $1`, [slug, reference, checkIn, checkOut, guests, status, name, total]);
const dashboard = async (query = "") => (await app.inject(`/api/admin/dashboard${query}`)).json() as Dashboard;
const list = async (query = "") => (await app.inject(`/api/admin/bookings?${query}`)).json() as AdminBookingPage;
const search = async (q: string) => (await list(`q=${encodeURIComponent(q)}`)).bookings.map((b) => b.reference);

test("an empty calendar gives zeros, not errors", async () => {
  const d = await dashboard();
  assert.deepEqual(d.stats, { arriving: 0, leaving: 0, staying: 0, monthPercent: 0, rating: d.stats.rating, reviews: d.stats.reviews });
  assert.ok(d.stats.rating! > 4 && d.stats.reviews > 0);
  assert.deepEqual(d.months.map((m) => m.month), ["2026-10", "2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04"]);
  assert.ok(d.months.every((m) => m.value === 0 && m.bookings === 0));
  assert.deepEqual([d.latest, d.staying, d.next], [[], [], null]);
  assert.equal(d.lands.length, 6);
  assert.ok(d.lands.every((l) => l.booked === 0 && l.nights === 6));
});

test("counts today's guests, booked nights and value", async () => {
  await add("saltline-house", "STAY", "2026-12-30", "2027-01-03", { guests: 4, total: 5000 });
  await add("ghat-top-room", "ARRIVE", "2027-01-01", "2027-01-02", { guests: 1, total: 300 });
  await add("the-net-loft", "LEAVE", "2026-12-29", "2027-01-01", { total: 700 });
  await add("the-net-loft", "SOON", "2027-01-05", "2027-01-10", { total: 900 });
  await add("the-net-loft", "GONE", "2027-01-20", "2027-01-22", { status: "cancelled", total: 4444 });
  const d = await dashboard();
  assert.deepEqual([d.stats.arriving, d.stats.leaving, d.stats.staying], [1, 1, 5]);
  assert.deepEqual(d.staying.map((s) => [s.stay, s.guests]), [["Ghat Top Room", 1], ["Saltline House", 4]]);
  assert.equal(d.next!.reference, "ARRIVE");
  const month = (iso: string) => d.months.find((m) => m.month === iso)!;
  assert.deepEqual([month("2026-12").value, month("2027-01").value, month("2027-01").bookings], [5700, 1200, 2]);
  const coast = (x: Dashboard) => x.lands.find((l) => l.land === "coast")!;
  assert.deepEqual([coast(d).booked, coast(d).nights], [1, 6]);
  const week = await dashboard("?days=7");
  // Saltline: nights of 1 and 2 January. Net Loft: 5, 6 and 7 January.
  assert.deepEqual([coast(week).booked, coast(week).nights], [5, 42]);
});

test("search finds guests, stays, towns and references, and treats % as text", async () => {
  await add("saltline-house", "OT-AAA", "2027-02-01", "2027-02-03", { name: "Meera Nair" });
  await add("ghat-top-room", "OT-BBB", "2027-02-01", "2027-02-03", { name: "100% Dev", status: "cancelled" });
  assert.deepEqual(await search("meera"), ["OT-AAA"]);
  assert.deepEqual(await search("agonda"), ["OT-AAA"]);
  assert.deepEqual(await search("Ghat Top"), ["OT-BBB"]);
  assert.deepEqual(await search("ot-b"), ["OT-BBB"]);
  assert.deepEqual(await search("%"), ["OT-BBB"]);
  assert.deepEqual(await search("nobody"), []);
  assert.equal((await search("")).length, 2);
});

test("filters by state and dates, and counts every state", async () => {
  await add("saltline-house", "PAST", "2026-12-20", "2026-12-23");
  await add("saltline-house", "NOW", "2026-12-30", "2027-01-02");
  await add("saltline-house", "LATER", "2027-02-10", "2027-02-12");
  await add("saltline-house", "SOON", "2027-01-05", "2027-01-08");
  await add("saltline-house", "OFF", "2027-01-05", "2027-01-08", { status: "cancelled" });
  await add("saltline-house", "SHUT", "2027-03-01", "2027-03-05", { status: "blocked" });
  const refs = async (query: string) => (await list(query)).bookings.map((b) => b.reference);
  assert.deepEqual(await refs("state=upcoming"), ["SOON", "LATER"]);
  assert.deepEqual(await refs("state=staying"), ["NOW"]);
  assert.deepEqual(await refs("state=past"), ["PAST"]);
  assert.deepEqual((await list("state=cancelled")).counts, { upcoming: 2, staying: 1, past: 1, cancelled: 1, held: 0 });
  // The night of the 7th is the last one, so nobody sleeps there on the 8th.
  assert.deepEqual((await refs("from=2027-01-07&to=2027-01-07")).sort(), ["OFF", "SOON"]);
  assert.deepEqual(await refs("from=2027-01-08&to=2027-02-09"), []);
  assert.deepEqual(await refs("from=2027-01-08"), ["LATER"]);
  for (const bad of ["state=blocked", "from=2027-02-30", "from=2027-02-02&to=2027-02-01", "page=0", "page=x", "size=5000", "q=a&q=b"])
    assert.equal((await app.inject(`/api/admin/bookings?${bad}`)).statusCode, 400, bad);
});

test("splits long lists into pages without losing or repeating any", async () => {
  await importSamples(app.db, "2027-01-01");
  const first = await list();
  assert.equal(first.bookings.length, 20);
  assert.equal(first.pages, Math.ceil(first.total / 20));
  const all = (await Promise.all(Array.from({ length: first.pages }, (_, i) => list(`page=${i + 1}`)))).flatMap((p) => p.bookings.map((b) => b.reference));
  assert.equal(new Set(all).size, first.total);
  assert.equal((await list("page=9999")).page, first.pages);
});

test("one booking's details", async () => {
  await add("saltline-house", "OT-AAA", "2027-02-01", "2027-02-03", { total: 5000 });
  await app.db.query("UPDATE app.bookings SET created_at = '2026-12-31T20:00:00Z', nightly = 2000, subtotal = 4000, cleaning = 680, service = 320");
  const d = (await app.inject("/api/admin/bookings/OT-AAA")).json() as AdminBookingDetail;
  assert.deepEqual([d.state, d.email, d.phone, d.bookedAt, d.cancelledAt, d.otherBookings, d.isDemo, d.live], ["upcoming", "ot-aaa@example.com", null, "2027-01-01T01:30", null, 0, false, true]);
  assert.deepEqual([d.nightly, d.subtotal, d.cleaning, d.service, d.total], [2000, 4000, 680, 320, 5000]);
  assert.equal((await app.inject("/api/admin/bookings/NOPE")).statusCode, 404);
});

test("the calendar shows what takes up nights, and counts the free ones", async () => {
  await add("saltline-house", "LEAVING", "2026-12-28", "2027-01-01");
  await add("saltline-house", "FIRST", "2027-01-01", "2027-01-03", { name: "Meera Nair" });
  await add("saltline-house", "OVER", "2027-01-27", "2027-02-04");
  await add("saltline-house", "AFTER", "2027-02-04", "2027-02-06");
  await add("saltline-house", "OFF", "2027-01-10", "2027-01-12", { status: "cancelled" });
  await add("the-net-loft", "SHUT", "2027-01-02", "2027-01-05", { status: "blocked" });
  const calendar = async (query = "") => (await app.inject(`/api/admin/calendar?${query}`)).json() as Calendar;
  const all = await calendar();
  assert.deepEqual([all.from, all.days, all.stays.length, all.freeByNight.length], ["2027-01-01", 28, 36, 28]);
  const row = (c: Calendar, slug: string) => c.stays.find((s) => s.slug === slug)!;
  assert.deepEqual(row(all, "saltline-house").entries.map((e) => [e.reference, e.state]), [["LEAVING", "past"], ["FIRST", "staying"], ["OVER", "upcoming"]]);
  assert.deepEqual(row(all, "saltline-house").entries[1], { reference: "FIRST", state: "staying", guest: "Meera Nair", checkIn: "2027-01-01", checkOut: "2027-01-03" });
  // Nights of 1, 2, 27 and 28 January are taken.
  assert.equal(row(all, "saltline-house").free, 24);
  assert.deepEqual([row(all, "the-net-loft").entries[0]!.state, row(all, "the-net-loft").free, row(all, "ghat-top-room").free], ["blocked", 25, 28]);
  assert.deepEqual(all.freeByNight.slice(0, 5), [35, 34, 35, 35, 36]);

  await app.db.query("UPDATE app.stays SET status = 'hidden' WHERE slug = 'the-net-loft'");
  await app.db.query("UPDATE app.stays SET status = 'draft' WHERE slug = 'ghat-top-room'");
  const coast = await calendar("land=coast&from=2027-02-03");
  assert.equal(coast.stays.length, 6);
  assert.equal(row(coast, "the-net-loft").hidden, true);
  assert.equal(coast.freeByNight[0], 4);
  assert.equal((await calendar()).stays.length, 35);
  for (const bad of ["from=2027-02-30", "from=9999-12-31", "from=0002-01-01", "land=moon"])
    assert.equal((await app.inject(`/api/admin/calendar?${bad}`)).statusCode, 400, bad);
});

test("refuses other ranges", async () => {
  assert.equal((await app.inject("/api/admin/dashboard?days=5000")).statusCode, 400);
});

test("answers only direct calls from this computer", async () => {
  await add("saltline-house", "OT-1", "2027-02-01", "2027-02-03");
  for (const url of ["/api/admin/dashboard", "/api/admin/bookings", "/api/admin/bookings/OT-1", "/api/admin/calendar"]) {
    assert.equal((await app.inject(url)).statusCode, 200);
    assert.equal((await app.inject({ url, remoteAddress: "192.168.1.20" })).statusCode, 403);
    assert.equal((await app.inject({ url, headers: { "x-forwarded-for": "127.0.0.1" } })).statusCode, 403);
    assert.equal((await app.inject({ url, headers: { "x-forwarded-host": "localhost:3100" } })).statusCode, 403);
    assert.equal((await app.inject({ url, headers: { host: "evil.example" } })).statusCode, 403);
  }
});

test("doesn't exist in production", async () => {
  const live = await buildApp(app.db, { secure: true });
  assert.equal((await live.inject("/api/admin/dashboard")).statusCode, 404);
  assert.equal((await live.inject("/api/listings")).statusCode, 200);
  await live.close();
});

test("every sample booking gets a price and a guest, once, and real ones are left alone", async () => {
  await add("saltline-house", "REAL-1", "2027-05-01", "2027-05-02", { total: 0 });
  await importSamples(app.db, "2027-01-01");
  const count = async () => (await app.db.query("SELECT count(*)::int AS n FROM app.bookings"))[0]!.n;
  const before = await count();
  assert.deepEqual(await app.db.query("SELECT reference FROM app.bookings WHERE is_demo AND (total <= 0 OR profile_id IS NULL OR created_at > now())"), []);
  assert.deepEqual(await app.db.query("SELECT total FROM app.bookings WHERE reference = 'REAL-1'"), [{ total: 0 }]);
  await importSamples(app.db, "2027-01-02");
  assert.equal(await count(), before);
  const d = await dashboard();
  assert.ok(d.months.slice(0, 5).every((m) => m.value > 0), JSON.stringify(d.months));
  assert.equal(d.latest.length, 6);
});
