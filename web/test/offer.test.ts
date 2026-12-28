import assert from "node:assert/strict";
import { test } from "node:test";
import type { ListingCard } from "../../api/src/types.ts";
import { sorted } from "../lib/filters";
import { dateRange } from "../lib/format";
import { cardHref, exampleStay, weekendRow } from "../lib/offer";
import { offer } from "./sample";

const photo = { src: "https://example.com/a.jpg", alt: "A room", caption: "Room" };
const stay = (slug: string, checkIn: string | null, checkOut: string | null, extra: Partial<ListingCard> = {}): ListingCard => ({
  slug, name: slug, place: "Town", state: "Goa", land: "city", kind: "Studio", price: 5000, guests: 2, bedrooms: 1, baths: 1,
  arrival: { from: "Station", time: "5 min" }, amenities: [], rating: 4, reviewCount: 3, cover: photo, photos: [photo], offer: { ...offer, checkIn, checkOut }, ...extra,
});

test("date ranges name the month once, unless it changes", () => {
  assert.equal(dateRange("2027-01-08", "2027-01-10"), "8 to 10 Jan");
  assert.equal(dateRange("2027-01-30", "2027-02-01"), "30 Jan to 1 Feb");
  assert.equal(dateRange("2026-12-31", "2027-01-02"), "31 Dec to 2 Jan");
  assert.equal(dateRange("2027-01-08", "2027-01-10", true), "8 to 10 January");
});

test("a card links to its offered dates and the searched guests", () => {
  assert.equal(cardHref(stay("a", "2027-01-08", "2027-01-10")), "/stays/a?checkIn=2027-01-08&checkOut=2027-01-10");
  assert.equal(cardHref(stay("a", "2027-01-08", "2027-01-10"), "4"), "/stays/a?checkIn=2027-01-08&checkOut=2027-01-10&guests=4");
  assert.equal(cardHref(stay("a", null, null)), "/stays/a");
});

test("sorting by price uses the full price", () => {
  const a = stay("a", null, null, { price: 100, offer: { ...offer, total: 900 } }), b = stay("b", null, null, { price: 200, offer: { ...offer, total: 500 } });
  assert.deepEqual(sorted([a, b], "price-low").map((s) => s.slug), ["b", "a"]);
  assert.deepEqual(sorted([a, b], "price-high").map((s) => s.slug), ["a", "b"]);
});

const on = (n: number, from: string, to: string) => Array.from({ length: n }, (_, i) => stay(`${from}-${i}`, from, to));

test("the weekend row holds stays free on the nearest offered dates", () => {
  const row = weekendRow([...on(2, "2027-01-15", "2027-01-17"), ...on(4, "2027-01-08", "2027-01-10"), stay("x", null, null)])!;
  assert.deepEqual([row.title, row.href, row.stays.length], ["Homes free 8 to 10 January", "/?checkIn=2027-01-08&checkOut=2027-01-10", 4]);
  assert.equal(weekendRow(on(20, "2027-01-08", "2027-01-10"))!.stays.length, 12);
});

test("the weekend row needs four stays", () => {
  assert.equal(weekendRow(on(3, "2027-01-08", "2027-01-10")), null);
  assert.equal(weekendRow([]), null);
});

test("the price example prefers a loved stay with dates", () => {
  const loved = { rating: 5, reviewCount: 2 }, plain = { rating: 4, reviewCount: 2 };
  const a = stay("a", null, null, loved), b = stay("b", "2027-01-08", "2027-01-10", plain), c = stay("c", "2027-01-08", "2027-01-10", loved);
  assert.equal(exampleStay([a, b, c])!.slug, "c");
  assert.equal(exampleStay([a, b])!.slug, "b");
  assert.equal(exampleStay([a])!.slug, "a");
  assert.equal(exampleStay([]), undefined);
});
