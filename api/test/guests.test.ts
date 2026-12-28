import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { Db } from "../src/db.js";
import { bestDiscount, tierFor, type OpenDiscount } from "../src/discounts.js";
import { GuestsStore } from "../src/guests.store.js";
import { importSamples } from "../src/samples/import.js";
import type { AdminGuestDetail, AdminGuestPage, Loyalty, Quote, SavedLoyalty } from "../src/types.js";
import { startApp, type Cookies, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());

const headers = { "x-otla-admin": "1" };
const list = async (query = "") => (await app.inject(`/api/admin/guests?${query}`)).json() as AdminGuestPage;
const names = async (query = "") => (await list(query)).guests.map((g) => g.name);
const open = async (key: string) => (await app.inject(`/api/admin/guests/${key}`)).json() as AdminGuestDetail;
const post = (path: string, payload: object = {}) => app.inject({ method: "POST", url: `/api/admin/${path}`, headers, payload });
const keyOf = async (email: string) => `a-${(await app.db.query<{ id: string }>("SELECT id FROM app.profiles WHERE email = $1", [email]))[0]!.id}`;
/** A booking the owner made, or the guest's own when there's an email. */
const add = (reference: string, checkIn: string, checkOut: string, { email = null as string | null, name = null as string | null, phone = null as string | null, status = "confirmed", total = 1000, slug = "the-net-loft" } = {}) =>
  app.db.query(`
    INSERT INTO app.bookings (reference, stay_id, profile_id, contact_name, contact_phone, made_by_owner, check_in, check_out, guests, status, total)
    SELECT $1, s.id, (SELECT id FROM app.profiles WHERE email = $2), $3, $4, $2::text IS NULL, $5::date, $6::date, 2, $7, $8 FROM app.stays s WHERE s.slug = $9`,
  [reference, email, name, phone, checkIn, checkOut, status, total, slug]);
const EMAIL = "guest@example.com";
const stayed = async (times: number) => { for (let i = 0; i < times; i++) await add(`DONE-${i}`, `2026-1${i % 3}-${10 + i}`, `2026-1${i % 3}-${11 + i}`, { email: EMAIL }); };
const nights = { listing: "saltline-house", checkIn: "2027-01-10", checkOut: "2027-01-13" };
const quote = async (cookies?: Cookies) => (await app.inject({ url: `/api/listings/${nights.listing}/quote?checkIn=${nights.checkIn}&checkOut=${nights.checkOut}`, cookies })).json() as Quote;
const book = (cookies: Cookies, over: object = {}) => app.inject({ method: "POST", url: "/api/bookings", cookies, payload: { ...nights, guests: 2, ...over } });

const LEVELS: Loyalty = { on: true, tiers: [{ name: "Regular", stays: 2, percent: 5 }, { name: "Family", stays: 5, percent: 10 }] };
const one = (over: Partial<OpenDiscount> = {}): OpenDiscount => ({ id: "d1", kind: "percent", value: 20, label: "Welcome back", expiresOn: null, ...over });

test("levels start at their number of stays", () => {
  assert.deepEqual([0, 1, 2, 4, 5, 50].map((n) => tierFor(n, LEVELS)?.name ?? null), [null, null, "Regular", "Regular", "Family", "Family"]);
  assert.equal(tierFor(50, { ...LEVELS, on: false }), null);
});

test("only the best discount counts, and never more than the nights", () => {
  assert.equal(bestDiscount(10000, 0, LEVELS, []), null);
  assert.deepEqual(bestDiscount(9999, 2, LEVELS, []), { amount: 500, label: "Regular guest, 5% off", id: null });
  assert.equal(bestDiscount(10000, 5, LEVELS, [one()])!.amount, 2000);
  assert.equal(bestDiscount(10000, 5, LEVELS, [one({ value: 5 })])!.id, null);
  assert.equal(bestDiscount(10000, 5, LEVELS, [one({ value: 10 })])!.id, null, "a tie keeps the one-off for later");
  assert.equal(bestDiscount(10000, 0, LEVELS, [one({ kind: "amount", value: 50000 })])!.amount, 10000);
  assert.equal(bestDiscount(10000, 0, LEVELS, [one(), one({ id: "d2", expiresOn: "2027-02-01" })])!.id, "d2", "the one ending soonest goes first");
});

test("bookings the owner made join the account, or each other, by phone number", async () => {
  await app.signUp(EMAIL);
  await app.db.query("UPDATE app.profiles SET phone = '+91 98470 12345'");
  await add("OWN-1", "2026-12-01", "2026-12-03", { name: "T. Guest", phone: "098470-12345", total: 5000 });
  await add("OWN-2", "2026-12-05", "2026-12-06", { name: "Ravi", phone: "90000 11111", total: 300 });
  await add("OWN-3", "2027-02-05", "2027-02-06", { name: "Ravi K", phone: "+91 9000011111", total: 400 });
  await add("OWN-4", "2026-11-05", "2026-11-06", { name: "Ravi", total: 1 });
  await add("OWN-5", "2026-11-08", "2026-11-09", { name: "Ravi", phone: "12345", total: 2 });
  const { guests, counts, summary } = await list();
  assert.deepEqual(guests.map((g) => [g.name, g.account, g.stays, g.coming, g.value]), [["Test Guest", true, 1, 0, 5000], ["Ravi K", false, 1, 1, 700], ["Ravi", false, 1, 0, 2], ["Ravi", false, 1, 0, 1]]);
  assert.deepEqual(counts, { all: 4, repeat: 1, coming: 1, none: 0 });
  assert.deepEqual(summary, { booked: 4, repeat: 1, value: 5703, repeatValue: 700, saved: 0, openDiscounts: 0 });
  assert.ok(!guests.some((g) => /9000011111/.test(g.key)), "the address never holds the number");
  assert.deepEqual((await open(guests[1]!.key)).history.map((b) => [b.reference, b.state]), [["OWN-3", "upcoming"], ["OWN-2", "past"]]);
  assert.equal((await post(`guests/${guests[1]!.key}/discounts`, { kind: "percent", value: 10 })).statusCode, 400);
});

test("a guest's stays are counted without reading everyone's bookings", async () => {
  await app.signUp(EMAIL);
  await app.db.query("UPDATE app.profiles SET phone = '+91 98470 12345'");
  await stayed(2);
  await add("OWN-1", "2026-12-20", "2026-12-22", { name: "T. Guest", phone: "098470-12345" });
  await app.db.query(`
    INSERT INTO app.bookings (reference, stay_id, contact_name, contact_phone, made_by_owner, check_in, check_out, guests, status)
    SELECT 'MANY-' || n, s.id, 'Someone', (9000000000 + n)::text, true, '2020-01-01'::date + n, '2020-01-02'::date + n, 1, 'confirmed' FROM app.stays s, generate_series(1, 1000) n WHERE s.slug = 'the-net-loft'`);
  await app.db.query("ANALYZE app.bookings");
  await app.db.query("ANALYZE app.profiles");
  const asked: [string, unknown[] | undefined][] = [];
  const watched: Db = { ...app.db, query: (sql, params) => { asked.push([sql, params]); return app.db.query(sql, params); } };
  const [me] = await app.db.query<{ id: string }>("SELECT id FROM app.profiles WHERE email = $1", [EMAIL]);
  assert.equal((await new GuestsStore(watched).standing(me!.id, "2027-01-01")).stays, 3);
  const [sql, params] = asked.find(([text]) => text.includes("AS stays"))!;
  const plan = (await app.db.query<{ "QUERY PLAN": string }>(`EXPLAIN ${sql}`, params)).map((r) => r["QUERY PLAN"]).join("\n");
  assert.doesNotMatch(plan, /Seq Scan on bookings/, plan);
});

test("cancelled bookings, blocks and holds don't make someone a repeat guest", async () => {
  await app.signUp(EMAIL);
  await add("GONE", "2026-12-01", "2026-12-03", { email: EMAIL, status: "cancelled" });
  await add("KEPT", "2026-12-04", "2026-12-06", { email: EMAIL });
  await add("HELD", "2027-03-01", "2027-03-02", { name: "Only Holding", phone: "9111111111", status: "held" });
  await add("BLOCK", "2027-04-01", "2027-04-02", { status: "blocked" });
  const { guests } = await list();
  assert.deepEqual(guests.map((g) => [g.name, g.stays, g.cancelled, g.nights, g.value]), [["Test Guest", 1, 1, 2, 1000]]);
  assert.deepEqual((await list("group=repeat")).guests, []);
});

test("search, order and groups", async () => {
  await app.signUp(EMAIL);
  await add("A", "2026-12-01", "2026-12-02", { name: "Anil 100%", phone: "98470 12345", total: 10 });
  await add("B", "2026-12-03", "2026-12-04", { name: "Bina", phone: "97000 00000", total: 999 });
  assert.deepEqual(await names(), ["Bina", "Anil 100%", "Test Guest"]);
  assert.deepEqual(await names("sort=name"), ["Anil 100%", "Bina", "Test Guest"]);
  assert.deepEqual(await names("group=none"), ["Test Guest"]);
  assert.deepEqual(await names("q=GUEST@"), ["Test Guest"]);
  assert.deepEqual(await names("q=%25"), ["Anil 100%"]);
  assert.deepEqual(await names(`q=${encodeURIComponent("+91 9847012345")}`), ["Anil 100%"]);
  assert.deepEqual(await names("q=nobody"), []);
  assert.equal((await list("q=nobody")).top.length, 2);
  assert.equal((await app.inject("/api/admin/guests?sort=other")).statusCode, 400);
  assert.equal((await app.inject("/api/admin/guests/a-nobody")).statusCode, 404);
});

test("a returning guest's price drops by itself, and the booking keeps it", async () => {
  const guest = await app.signUp(EMAIL);
  await stayed(1);
  assert.equal((await quote(guest)).discount, null);
  await add("DONE-MORE", "2026-12-20", "2026-12-22", { email: EMAIL });
  assert.equal((await quote()).total, 28116, "nobody logged in, no discount");
  const q = await quote(guest);
  assert.deepEqual([q.subtotal, q.discount, q.service, q.total], [25200, { amount: 1260, label: "Regular guest, 5% off" }, 2016, 26856]);
  const booked = (await book(guest, { total: q.total })).json();
  assert.equal(booked.total, 26856);
  const [saved] = await app.db.query("SELECT subtotal, discount, discount_label, discount_id, total FROM app.bookings WHERE reference = $1", [booked.reference]);
  assert.deepEqual(saved, { subtotal: 25200, discount: 1260, discount_label: "Regular guest, 5% off", discount_id: null, total: 26856 });
  const detail = (await app.inject(`/api/admin/bookings/${booked.reference}`)).json();
  assert.deepEqual([detail.discount, detail.discountLabel, detail.guestKey], [1260, "Regular guest, 5% off", await keyOf(EMAIL)]);
  assert.equal((await list()).summary.saved, 1260);
});

test("a one-off discount works for one booking, and comes back if that's cancelled", async () => {
  const guest = await app.signUp(EMAIL);
  const key = await keyOf(EMAIL);
  const given = (await post(`guests/${key}/discounts`, { kind: "amount", value: 500, label: "Sorry about the rain" })).json() as AdminGuestDetail;
  assert.deepEqual(given.discounts.map((d) => [d.label, d.state]), [["Sorry about the rain", "open"]]);
  assert.equal((await quote(guest)).total, 27616);
  const { reference } = (await book(guest)).json();
  assert.equal((await quote(guest)).total, 28116);
  assert.deepEqual((await open(key)).discounts.map((d) => [d.state, d.usedBy]), [["used", reference]]);
  assert.equal((await post(`discounts/${given.discounts[0]!.id}/remove`)).statusCode, 409);
  await app.inject({ method: "POST", url: `/api/bookings/${reference}/cancel`, cookies: guest });
  assert.equal((await quote(guest)).total, 27616);
  assert.equal((await post(`discounts/${given.discounts[0]!.id}/remove`)).json().discounts[0].state, "removed");
  assert.equal((await quote(guest)).total, 28116);
});

test("two bookings at once can't share one discount", async () => {
  const guest = await app.signUp(EMAIL);
  await post(`guests/${await keyOf(EMAIL)}/discounts`, { kind: "percent", value: 50 });
  await Promise.all([book(guest), book(guest, { listing: "the-net-loft" }), book(guest, { listing: "ghat-top-room" })]);
  assert.equal((await app.db.query("SELECT 1 FROM app.bookings WHERE discount_id IS NOT NULL")).length, 1);
});

test("a price that changed since it was shown is asked about again", async () => {
  const guest = await app.signUp(EMAIL);
  await post(`guests/${await keyOf(EMAIL)}/discounts`, { kind: "percent", value: 10, expiresOn: "2027-01-02" });
  const { total } = await quote(guest);
  app.setToday("2027-01-03");
  const res = await book(guest, { total });
  assert.deepEqual([res.statusCode, /price has changed/.test(res.json().error)], [409, true]);
  assert.equal((await app.db.query("SELECT 1 FROM app.bookings")).length, 0);
  assert.equal((await open(await keyOf(EMAIL))).discounts[0]!.state, "ended");
});

test("a discount belongs to one guest", async () => {
  await app.signUp(EMAIL);
  const other = await app.signUp("other@example.com");
  await post(`guests/${await keyOf(EMAIL)}/discounts`, { kind: "percent", value: 50 });
  assert.equal((await quote(other)).discount, null);
});

test("discounts that make no sense are refused", async () => {
  await app.signUp(EMAIL);
  const path = `guests/${await keyOf(EMAIL)}/discounts`;
  for (const bad of [{ kind: "percent", value: 101 }, { kind: "percent", value: 0 }, { kind: "amount", value: 1.5 }, { kind: "free", value: 1 }, { kind: "amount", value: 5, expiresOn: "2026-12-31" }])
    assert.equal((await post(path, bad)).statusCode, 400, JSON.stringify(bad));
  assert.equal((await post("guests/a-00000000-0000-0000-0000-000000000000/discounts", { kind: "percent", value: 5 })).statusCode, 404);
  assert.equal((await post("discounts/nonsense/remove")).statusCode, 404);
});

test("the owner can change the levels, and an older tab can't undo it", async () => {
  const guest = await app.signUp(EMAIL);
  await stayed(1);
  const save = (payload: object) => app.inject({ method: "PUT", url: "/api/admin/loyalty", headers, payload });
  const { loyalty } = await list();
  assert.deepEqual(loyalty.tiers.map((t) => [t.stays, t.percent]), [[2, 5], [5, 10], [10, 15]]);
  const next = await save({ version: loyalty.version, on: true, tiers: [{ name: "Gold", stays: 3, percent: 20 }, { name: "Friend", stays: 1, percent: 10 }] });
  assert.deepEqual((next.json() as SavedLoyalty).tiers.map((t) => t.name), ["Friend", "Gold"]);
  assert.equal((await quote(guest)).discount!.label, "Friend guest, 10% off");
  assert.equal((await open(await keyOf(EMAIL))).next!.name, "Gold");
  const old = await save({ version: loyalty.version, on: false, tiers: loyalty.tiers });
  assert.deepEqual([old.statusCode, old.json().latest.tiers.length], [409, 2]);
  const { version } = next.json() as SavedLoyalty;
  for (const tiers of [[], [{ name: "A", stays: 1, percent: 10 }, { name: "B", stays: 1, percent: 10 }], [{ name: "A", stays: 1, percent: 10 }, { name: "B", stays: 2, percent: 5 }], [{ name: "A", stays: 1, percent: 51 }], [{ name: "a", stays: 1, percent: 1 }, { name: "A", stays: 2, percent: 1 }]])
    assert.equal((await save({ version, on: true, tiers })).statusCode, 400, JSON.stringify(tiers));
  assert.equal((await save({ version, on: false, tiers: [{ name: "Friend", stays: 1, percent: 10 }] })).statusCode, 200);
  assert.equal((await quote(guest)).discount, null);
});

test("only the owner's panel gets in", async () => {
  await app.signUp(EMAIL);
  const path = `/api/admin/guests/${await keyOf(EMAIL)}/discounts`;
  assert.equal((await app.inject({ method: "POST", url: path, payload: { kind: "percent", value: 90 } })).statusCode, 403);
  assert.equal((await app.inject({ url: "/api/admin/guests", headers: { "x-forwarded-for": "10.0.0.5" } })).statusCode, 403);
});

test("sample guests range from newcomers to regulars, and stay put", async () => {
  await importSamples(app.db, "2027-01-01");
  const before = await list("sort=stays");
  assert.ok(before.guests[0]!.stays >= 8 && before.guests[0]!.stays <= 30, String(before.guests[0]!.stays));
  const { all, repeat } = before.counts;
  assert.ok(repeat > all * 0.3 && repeat < all * 0.95, `${repeat} of ${all}`);
  await importSamples(app.db, "2027-01-01");
  assert.deepEqual((await list("sort=stays")).guests, before.guests);
});
