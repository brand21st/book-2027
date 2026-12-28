import assert from "node:assert/strict";
import { test } from "node:test";
import type { CalendarEntry, CalendarStay, Room } from "../../api/src/types.ts";
import { dateOf, dateReady, endText, homeEntries, lanes, lockedNote, moveFirst, periodOf, pick, step, viewOf } from "../lib/calendar.ts";

const room = (id: string): Room => ({ id, name: `Room ${id}`, sleeps: 2 });
const [a, b] = [room("a"), room("b")];
const entry = (reference: string, checkIn: string, checkOut: string, rooms: Room[] | null = null): CalendarEntry =>
  ({ reference, kind: "guest", state: "upcoming", guest: "Meera Nair", checkIn, checkOut, rooms, until: null, reason: null });
const stay = (rooms: Room[], entries: CalendarEntry[]): CalendarStay => ({ slug: "home", name: "Home", place: "Agonda", hidden: false, free: 0, rooms, roomsFree: [], entries });
const TODAY = "2027-01-05";

test("an unknown view is the week", () => {
  assert.deepEqual(["day", "month", "week", "", "year", "constructor"].map(viewOf), ["day", "month", "week", "week", "week", "week"]);
});

test("a period starts where the view says", () => {
  assert.deepEqual(periodOf("day", "2027-01-20"), { from: "2027-01-20", days: 1 });
  assert.deepEqual(periodOf("week", "2027-01-20"), { from: "2027-01-20", days: 7 });
  assert.deepEqual(periodOf("month", "2028-02-20"), { from: "2028-02-01", days: 29 });
  assert.deepEqual(periodOf("month", "2027-12-31"), { from: "2027-12-01", days: 31 });
});

test("steps go one day, week or month at a time, over the ends of months and years", () => {
  assert.equal(step("day", "2026-12-31", 1), "2027-01-01");
  assert.equal(step("week", "2027-01-03", -1), "2026-12-27");
  assert.equal(step("month", "2027-01-31", 1), "2027-02-01");
  assert.equal(step("month", "2027-01-15", -1), "2026-12-01");
});

test("the whole home is one lane, and shows in every room's lane too", () => {
  const home = stay([a, b], [entry("ALL", "2027-01-10", "2027-01-12"), entry("ONE", "2027-01-12", "2027-01-14", [b])]);
  assert.deepEqual(lanes(home).map((l) => [l.room?.id ?? null, l.entries.map((e) => e.reference)]), [[null, ["ALL", "ONE"]], ["a", ["ALL"]], ["b", ["ALL", "ONE"]]]);
  assert.equal(lanes(stay([], [])).length, 1);
});

test("nights can be picked in either order, and the leaving day follows the last one", () => {
  const home = stay([], [entry("X", "2027-01-10", "2027-01-12")]);
  assert.deepEqual(pick(home, null, "2027-01-06", "2027-01-08", TODAY), { checkIn: "2027-01-06", checkOut: "2027-01-09" });
  assert.deepEqual(pick(home, null, "2027-01-08", "2027-01-06", TODAY), { checkIn: "2027-01-06", checkOut: "2027-01-09" });
  assert.deepEqual(pick(home, null, "2027-01-12", "2027-01-12", TODAY), { checkIn: "2027-01-12", checkOut: "2027-01-13" });
});

test("taken and past nights can't be picked", () => {
  const home = stay([a, b], [entry("X", "2027-01-10", "2027-01-12", [a])]);
  assert.equal(pick(home, null, "2027-01-08", "2027-01-10", TODAY), null);
  assert.equal(pick(home, a, "2027-01-08", "2027-01-14", TODAY), null);
  assert.deepEqual(pick(home, b, "2027-01-08", "2027-01-14", TODAY), { checkIn: "2027-01-08", checkOut: "2027-01-15" });
  assert.equal(pick(home, b, "2027-01-04", "2027-01-06", TODAY), null);
});

test("a hold that ends at midnight ends with the day before", () => {
  assert.equal(endText("2027-01-04T00:00"), "end of 3 Jan");
  assert.equal(endText("2027-01-04T18:30"), "18:30, 4 Jan");
});

test("what can't be changed says why, in words that fit it", () => {
  assert.equal(lockedNote({ kind: "block", state: "cancelled" }), "These dates were released, so they can only be read.");
  assert.equal(lockedNote({ kind: "own", state: "cancelled" }), "This booking was cancelled, so it can only be read.");
  assert.equal(lockedNote({ kind: "hold", state: "cancelled" }), "This hold has ended, so it can only be read.");
  assert.equal(lockedNote({ kind: "block", state: "blocked" }), "These dates are over, so they can only be read.");
});

test("only real dates in the address count", () => {
  assert.equal(dateOf("2028-02-29"), "2028-02-29");
  for (const wrong of ["", "2027-02-29", "2027-13-01", "1999-12-31", "tomorrow"]) assert.equal(dateOf(wrong), "", wrong);
});

test("a date is only used once its year is finished", () => {
  for (const typed of ["0002-03-15", "0020-03-15", "0202-03-15"]) assert.equal(dateReady(typed), false, typed);
  assert.equal(dateReady("2027-03-15"), true);
});

test("an empty date counts only where clearing it means something", () => {
  assert.equal(dateReady(""), false);
  assert.equal(dateReady("", true), true);
});

test("typing a year into the first date leaves the length alone", () => {
  let range = { checkIn: "2026-12-28", checkOut: "2026-12-30", nights: 2 };
  for (const typed of ["2026-01-05", "0002-01-05", "0020-01-05", "0202-01-05", "", "2027-01-05"]) range = moveFirst(range, typed, "2026-12-28");
  assert.deepEqual(range, { checkIn: "2027-01-05", checkOut: "2027-01-07", nights: 2 });
});

test("moving the first date earlier keeps the leaving day", () => {
  assert.deepEqual(moveFirst({ checkIn: "2027-01-05", checkOut: "2027-01-07", nights: 2 }, "2027-01-03", "2026-12-28"), { checkIn: "2027-01-03", checkOut: "2027-01-07", nights: 4 });
});

test("a home's own row shows whoever has all of it, and stays in rooms it no longer has", () => {
  const room = (id: string) => ({ id, name: id, sleeps: 2 });
  const entry = (reference: string, rooms: Room[] | null) => ({ reference, rooms }) as CalendarEntry;
  const stay = { rooms: [room("a"), room("b")], entries: [entry("whole", null), entry("in-a", [room("a")]), entry("archived", [room("old")])] };
  assert.deepEqual(homeEntries(stay).map((e) => e.reference), ["whole", "archived"]);
  assert.deepEqual(homeEntries({ ...stay, rooms: [] }).map((e) => e.reference), ["whole", "in-a", "archived"]);
});
