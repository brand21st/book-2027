import assert from "node:assert/strict";
import { test } from "node:test";
import type { LandingRow, ListingCard, RowFilter } from "../../api/src/types.ts";
import { isLoved, ratingText } from "../lib/format";
import { fillRow } from "../lib/rows";
import { offer } from "./sample";

const photo = { src: "https://example.com/a.jpg", alt: "A room", caption: "Room" };
const card = (over: Partial<ListingCard>): ListingCard => ({
  slug: "x", name: "X", place: "Town", state: "Goa", land: "city", kind: "Studio", price: 5000, guests: 2, bedrooms: 1, baths: 1,
  arrival: { from: "Station", time: "5 min" }, amenities: [], rating: 4, reviewCount: 3, cover: photo, photos: [photo], offer, ...over,
});
const coast = card({ slug: "coast", land: "coast", rating: 4.9 });
const hill = card({ slug: "hill", land: "hills", state: "Kerala", price: 2999, rating: 4.8 });
const big = card({ slug: "big", price: 3000, guests: 6, rating: null, reviewCount: 0 });
const stays = [coast, hill, big];
const row = (filter: RowFilter): LandingRow => ({ id: "r", title: "R", note: null, kind: "filter", filter });

test("filter rows pick matching stays and link to the same search", () => {
  assert.deepEqual(fillRow(row({ land: "coast" }), stays), { href: "/?land=coast", stays: [coast] });
  assert.deepEqual(fillRow(row({ state: "Kerala" }), stays), { href: "/?place=Kerala", stays: [hill] });
  assert.deepEqual(fillRow(row({ maxPrice: 2999 }), stays), { href: "/?sort=price-low", stays: [hill] });
  assert.deepEqual(fillRow(row({ minGuests: 6 }), stays), { href: "/?guests=6", stays: [big] });
  assert.deepEqual(fillRow(row({ loved: true, limit: 1 }), stays), { href: "/?sort=rating", stays: [coast] });
  assert.deepEqual(fillRow(row({}), stays), { href: "/?sort=featured", stays });
});

test("a row can combine rules", () => {
  assert.deepEqual(fillRow(row({ land: "hills", minGuests: 2, maxPrice: 3000 }), stays), { href: "/?land=hills&guests=2&sort=price-low", stays: [hill] });
});

test("picked rows keep the owner's order and skip stays that are gone", () => {
  const picked: LandingRow = { id: "p", title: "P", note: null, kind: "picked", slugs: ["hill", "gone", "coast"] };
  assert.deepEqual(fillRow(picked, stays), { href: undefined, stays: [hill, coast] });
});

test("a stay without reviews is New, and not loved", () => {
  assert.equal(ratingText(null), "New");
  assert.equal(ratingText(4.75), "4.8");
  assert.equal(isLoved({ rating: null, reviewCount: 0 }), false);
  assert.equal(isLoved({ rating: 4.8, reviewCount: 2 }), true);
});
