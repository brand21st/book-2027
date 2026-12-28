import assert from "node:assert/strict";
import { test } from "node:test";
import type { ListingCard } from "../../api/src/types.ts";
import { extras, matching, type Filters } from "../lib/filters";
import { offer } from "./sample";

const photo = { src: "https://example.com/a.jpg", alt: "A room", caption: "Room" };
const card = (over: Partial<ListingCard>): ListingCard => ({
  slug: "x", name: "X", place: "Town", state: "Goa", land: "city", kind: "Studio", price: 5000, guests: 2, bedrooms: 1, baths: 1,
  arrival: { from: "Station", time: "5 min" }, amenities: ["Wi-Fi, 80 Mbps"], rating: 4, reviewCount: 3, cover: photo, photos: [photo], offer, ...over,
});
const none: Filters = { has: [], type: [], town: "", min: null, max: null, sort: "featured" };
const wifi = extras.find((o) => o.id === "wifi")!;

test("Wi-Fi matches amenity text and misses a stay that doesn't list it", () => {
  assert.equal(wifi.test(card({})), true);
  assert.equal(wifi.test(card({ amenities: ["Kitchen"] })), false);
});

test("amenity filters treat a stay with no amenities list as having none", () => {
  const stay = card({ amenities: undefined });
  assert.equal(wifi.test(stay), false);
  assert.equal(matching([stay], { ...none, has: ["wifi"] }).length, 0);
});
