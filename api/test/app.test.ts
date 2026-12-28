import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { buildApp } from "../src/app.js";
import { listings } from "../src/data.js";
import { createStore } from "../src/store.js";
import { LANDS, type ListingCard, type MyBooking } from "../src/types.js";

let app: Awaited<ReturnType<typeof buildApp>>;
let store: ReturnType<typeof createStore>;
let now: string;
let guest: Record<string, string>;

const PASSWORD = "test-password-1";
const cookiesOf = (res: { cookies: { name: string; value: string }[] }) => Object.fromEntries(res.cookies.map((c) => [c.name, c.value]));
async function signUp(email: string) {
  const res = await app.inject({ method: "POST", url: "/api/account", payload: { name: "Test Guest", email, password: PASSWORD } });
  assert.equal(res.statusCode, 201);
  return cookiesOf(res);
}
const logIn = (email: string, password: string) => app.inject({ method: "POST", url: "/api/session", payload: { email, password } });
const mine = async (cookies: Record<string, string>) => (await app.inject({ url: "/api/bookings", cookies })).json().bookings as MyBooking[];
const cancel = (reference: string, cookies = guest) => app.inject({ method: "POST", url: `/api/bookings/${reference}/cancel`, cookies });
beforeEach(async () => {
  store = createStore(":memory:");
  now = "2027-01-01";
  app = await buildApp(store, { today: () => now });
  guest = await signUp("guest@example.com");
});
afterEach(async () => { await app.close(); store.close(); });

const stay = { listing: "saltline-house", checkIn: "2027-01-10", checkOut: "2027-01-13", guests: 2 };
const book = (over: object = {}, cookies = guest) => app.inject({ method: "POST", url: "/api/bookings", cookies, payload: { ...stay, ...over } });
const list = async (query: string) => (await app.inject(`/api/listings?${query}`)).json().listings as ListingCard[];

test("lists and filters stays", async () => {
  assert.equal((await list("")).length, listings.length);
  assert.ok((await list("")).every((l) => Array.isArray(l.photos) && l.photos.length > 0));
  assert.ok((await list("land=hills")).every((l) => l.land === "hills"));
  assert.ok((await list("guests=6")).every((l) => l.guests >= 6));
  const prices = (await list("sort=price-low")).map((l) => l.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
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

test("sign-up checks its input and refuses a used email in any case", async () => {
  const send = (over: object) => app.inject({ method: "POST", url: "/api/account", payload: { name: "New", email: "new@example.com", password: PASSWORD, ...over } });
  for (const over of [{ email: "nope" }, { name: "   " }, { password: "short" }]) assert.equal((await send(over)).statusCode, 400);
  assert.equal((await send({ email: "GUEST@example.com" })).statusCode, 409);
});

test("log in, stay logged in, log out", async () => {
  const wrong = await logIn("guest@example.com", "not-the-password");
  const unknown = await logIn("nobody@example.com", PASSWORD);
  assert.deepEqual([wrong.statusCode, unknown.statusCode], [401, 401]);
  assert.equal(wrong.body, unknown.body);

  const res = await logIn("Guest@Example.com", PASSWORD);
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().password, undefined);
  assert.match(String(res.headers["set-cookie"]), /HttpOnly.*SameSite=Lax/);
  const cookies = cookiesOf(res);
  assert.equal((await app.inject({ url: "/api/account", cookies })).json().email, "guest@example.com");
  assert.equal((await app.inject({ method: "DELETE", url: "/api/session", cookies })).statusCode, 204);
  assert.equal((await app.inject({ url: "/api/account", cookies })).statusCode, 401);
});

test("password guessing is slowed down for each account", async () => {
  for (let i = 0; i < 10; i++) assert.equal((await logIn("guest@example.com", "bad-guess")).statusCode, 401);
  const blocked = await logIn("guest@example.com", PASSWORD);
  assert.equal(blocked.statusCode, 429);
  assert.match(blocked.json().error, /wait/);
  assert.equal((await logIn("other@example.com", "bad-guess")).statusCode, 401);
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
  const other = await signUp("other@example.com");
  const { reference } = (await book()).json();
  assert.equal((await mine(other)).length, 0);
  assert.equal((await cancel(reference, other)).statusCode, 404);
  assert.equal((await mine(guest))[0]!.status, "upcoming");
});

test("a stay that has started can't be cancelled", async () => {
  const { reference } = (await book()).json();
  now = "2027-01-10";
  assert.equal((await cancel(reference)).statusCode, 409);
  assert.equal((await mine(guest))[0]!.status, "current");
  now = "2027-01-13";
  assert.equal((await mine(guest))[0]!.status, "past");
});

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

test("seeding fills only never-booked properties, and is safe to repeat", async () => {
  await book();
  const slugs = listings.map((l) => l.slug);
  store.seed(slugs, now);
  store.seed(slugs, now);
  assert.equal(store.booked("saltline-house", now).length, 1);
  assert.equal(store.booked("ghat-top-room", now).length, 3);
});
