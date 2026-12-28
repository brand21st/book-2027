import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { importSamples } from "../src/samples/import.js";
import type { SiteContent } from "../src/types.js";
import { startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); });
afterEach(() => app.close());
const site = async () => (await app.inject("/api/site")).json() as SiteContent;
const set = (key: string, value: object) => app.db.query("INSERT INTO app.site_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = excluded.value", [key, JSON.stringify(value)]);

test("the site content matches today's landing page", async () => {
  const { rows, tabs, footer } = await site();
  assert.deepEqual(rows.map((r) => r.id), ["loved", "coast", "kerala", "rajasthan", "hills", "backwater", "budget", "forest", "desert", "city", "groups"]);
  assert.deepEqual(tabs.map((t) => t.label), ["Coast", "Hills", "Desert", "Backwaters", "Forest", "Old city"]);
  assert.deepEqual(rows[0], { id: "loved", title: "Homes guests love", note: "Rated 4.8 or higher by the people who stayed", kind: "filter", filter: { loved: true, limit: 12 } });
  assert.equal(footer.bookingSteps.length, 3);
});

test("hidden rows and tabs are left out and order is respected", async () => {
  await app.db.query("UPDATE app.landing_rows SET visible = false WHERE id = 'loved'");
  await app.db.query("UPDATE app.landing_rows SET position = -1 WHERE id = 'groups'");
  await set("tabs", [{ land: "hills", label: "Mountains", visible: true }, { land: "coast", label: "Coast", visible: false }]);
  const { rows, tabs } = await site();
  assert.equal(rows[0]!.id, "groups");
  assert.ok(!rows.some((r) => r.id === "loved"));
  assert.deepEqual(tabs, [{ land: "hills", label: "Mountains" }]);
});

test("a hand-picked row lists its stays in order", async () => {
  await app.db.query("INSERT INTO app.landing_rows (id, title, position, kind, settings) VALUES ('mine', 'My picks', -1, 'picked', $1)", [JSON.stringify({ slugs: ["ghat-top-room", "saltline-house"] })]);
  assert.deepEqual((await site()).rows[0], { id: "mine", title: "My picks", note: null, kind: "picked", slugs: ["ghat-top-room", "saltline-house"] });
});

test("an empty database still gives default content", async () => {
  await app.db.query("DELETE FROM app.site_settings");
  await app.db.query("DELETE FROM app.landing_rows");
  const res = await app.inject("/api/site");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().tabs.length, 6);
  assert.deepEqual(res.json().rows, []);
});

test("importing samples again keeps the owner's rows and text", async () => {
  await app.db.query("UPDATE app.landing_rows SET title = 'Best loved' WHERE id = 'loved'");
  await set("footer", { bookingSteps: ["Just call me"], note: "Mine" });
  await importSamples(app.db, "2027-01-01", { bookings: false });
  const { rows, footer } = await site();
  assert.equal(rows[0]!.title, "Best loved");
  assert.deepEqual(footer, { bookingSteps: ["Just call me"], note: "Mine" });
});

test("service fee and longest stay come from settings", async () => {
  const quote = (from: string, to: string) => app.inject(`/api/listings/saltline-house/quote?checkIn=${from}&checkOut=${to}`);
  await set("booking", { servicePercent: 10, maxNights: 5 });
  assert.equal((await quote("2027-01-10", "2027-01-13")).json().service, 2520);
  const long = await quote("2027-01-10", "2027-01-16");
  assert.deepEqual([long.statusCode, long.json().error], [400, "Stays can be up to 5 nights."]);
  assert.equal((await app.inject("/api/listings/saltline-house")).json().maxNights, 5);
});
