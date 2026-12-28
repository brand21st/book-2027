# Rooms, Blocked Dates and Holds Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner can block or hold dates for a home or its rooms from a day, week or month calendar, and guests can't book those nights.

**Architecture:** Each booking, block and hold is one `app.bookings` row plus one `app.booking_rooms` row per room it takes. Triggers keep the two in step, and one exclusion constraint on `booking_rooms` refuses every clash. NestJS adds local-only admin routes for changes. The admin app sends changes through its own server.

**Tech Stack:** Postgres 17 / PGlite, NestJS 12 on Fastify 5, Next 16, React 19, Tailwind 4, shadcn, `node:test` through tsx. No new runtime dependencies.

**Spec:** [the approved design](../specs/2026-12-28-rooms-blocks-holds-design.md)

## Global Constraints

- Work only in `D:\2027 BOOK APP\.claude\worktrees\admin-dashboard`, on branch `admin-dashboard`. Commit there. Don't push, and don't merge into another branch.
- Never open, print or commit `api/.env` or any `DATABASE_URL`. Never run anything against the real database. The owner runs `supabase db push` and `npm run test:live -w api`.
- Never `git add -A` or `git add .`; name the paths. Never use bare `git stash`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Prices are whole rupees. Dates are selected `::text`. "Today" comes from the injected `today()`, India time. End times go over the API as India time, `YYYY-MM-DDTHH:MM`.
- Public routes and response shapes don't change. No block reason, contact name, phone or note appears in one.
- Every change to a home first runs `SELECT id FROM app.stays WHERE … FOR NO KEY UPDATE` in the same transaction.
- Limits: blocks 365 nights; holds and the owner's bookings `settings.maxNights` (30); leaving day at most 730 days after today; 20 rooms a home; names 80 characters, phones 30, notes 500.
- Admin routes answer only on this computer and don't exist in production.
- The panel works at 375 px, in light and dark, and with a keyboard.
- The API on port 4230 and the admin app on 3200 are this branch's. Restart the API after changing it. Leave other ports alone.

## Review Focus

Each has its test in the task named.

1. Two rooms of one home taken on the same night: that night counts once against the homes free, not twice (Task 7).
2. A hold runs out while its form is open: saving or confirming says so and changes nothing (Task 5).
3. An entry moved by one day overlaps its own old dates: it's allowed (Task 4).
4. An entry uses a room that was archived after it ended: the calendar still opens and names the room (Task 7).
5. A page left open past midnight: the next refresh moves "today", and a first night that is now yesterday is refused with a clear message (Task 4).

## Files

| File | Holds |
|---|---|
| `supabase/migrations/20261229000002_rooms_and_holds.sql` | Tables, columns, constraint, triggers |
| `api/src/nights.ts` | The one definition of "takes up nights now" |
| `api/src/holds.timer.ts` | Marks finished holds each minute |
| `api/src/entries.store.ts` | Creates, edits, releases and confirms blocks, holds and own bookings; finds clashes |
| `api/src/rooms.store.ts` | Reads and saves a home's rooms |
| `api/src/calendar.store.ts` | Calendar and day reads, moved out of `admin.store.ts` |
| `api/src/changes.controller.ts` | All new `/api/admin` routes |
| `api/src/changes.guard.ts` | Refuses changes that came from another website |
| `api/src/samples/rooms.ts` | Sample rooms, blocks and holds |
| `web/lib/taken.ts`, `web/lib/use-fresh.ts` | "Have my dates gone?" and the regular refresh |
| `admin/app/changes/[...path]/route.ts` | Passes changes from the panel to the API |
| `admin/lib/{calendar,changes}.ts` | Periods and night picking; sending changes |
| `admin/components/calendar/*` | Views, night picking, entry form, rooms form |

---

### Task 1: Save the admin work and bring in the newest site

**Files:** everything already changed or new on this branch; no new code.

- [ ] **Step 1:** Commit the finished admin work in one commit, naming these paths: `.claude/launch.json README.md api/src api/test/admin.test.ts package.json package-lock.json admin docs/superpowers`. Check `git status --short` first: no `.env*` file may be listed. Message: `feat: add the admin panel with dashboard, bookings and calendar`.
- [ ] **Step 2:** `git merge --no-edit stage-1-database`. If files conflict, keep both sides' changes; stop and ask if the two sides change the same behaviour.
- [ ] **Step 3:** Run `npm install`, `npm test -w api`, `npm test -w web`, `npm run typecheck`. Expected: all pass, no type errors.

### Task 2: Rooms in the database

**Files:**
- Create: `supabase/migrations/20261229000002_rooms_and_holds.sql`, moved from [the tried SQL](2026-12-28-rooms-blocks-holds.sql)
- Modify: `api/src/bookings.store.ts` (`cancel`), `api/src/samples/bookings.ts` (history insert), `api/test/live/double-booking.ts`
- Test: `api/test/rooms-schema.test.ts`, `api/test/samples.test.ts`

**Interfaces:**
- Produces: tables `app.rooms (id, stay_id, name, sleeps, position, archived)` and `app.booking_rooms (booking_id, room_id, …)`. Insert only `booking_id` and `room_id`; a trigger fills the rest. New `app.bookings` columns `whole_home, made_by_owner, contact_name, contact_phone, note, block_reason, updated_at`, and status `released`. `isOverlap` works unchanged.
- To change an entry's rooms, in one transaction: delete its `booking_rooms`, update the booking, insert the new rooms. A whole-home booking gets its rows by itself.

- [ ] **Step 1: Write the failing tests** in `rooms-schema.test.ts`. Use the `addStay` pattern from `schema.test.ts`, plus `addRoom(stayId, name)` and `take(ref, roomIds, from, to, status)`:

```ts
test("one room can't be taken twice, but two rooms can share nights", async () => {
  await take("A", [r1], "2027-03-01", "2027-03-05");
  await take("B", [r2], "2027-03-01", "2027-03-05");
  for (const status of ["held", "confirmed", "blocked"])
    await assert.rejects(take(`X-${status}`, [r1], "2027-03-04", "2027-03-06", status), isOverlap);
  await take("C", [r1], "2027-03-05", "2027-03-06");
});
test("the whole home and its rooms close each other", async () => {
  await take("ROOM", [r1], "2027-03-01", "2027-03-05");
  await assert.rejects(whole("HOME", "2027-03-04", "2027-03-06"), isOverlap);
  await whole("HOME2", "2027-04-01", "2027-04-03");
  await assert.rejects(take("ROOM2", [r2], "2027-04-02", "2027-04-04"), isOverlap);
});
test("a finished hold gives way to the next booking", async () => {
  await whole("HOLD", "2027-06-01", "2027-06-03", "held", new Date(Date.now() - 60_000));
  await whole("NEXT", "2027-06-01", "2027-06-03");
  assert.equal(await statusOf("HOLD"), "expired");
});
```

  Also: a booking with no room is refused at commit with constraint `booking_has_room`; another home's room is refused with code `23503`; cancelling frees nights; moving dates moves the room rows; deleting a booking and then its stay works; a new stay has exactly one room, "Whole home".
- [ ] **Step 2: Write the failing migration test:** run only the two older migration files on an empty PGlite, add a stay with a confirmed, a cancelled and a blocked booking, then run the new file. Expect 3 bookings, all `whole_home`, 3 `booking_rooms` rows of which 2 have `takes_nights`, the block's reason `other`, and a clash still refused with `isOverlap`.
- [ ] **Step 3:** Run `npm test -w api`. Expected: the new tests fail with `relation "app.rooms" does not exist`.
- [ ] **Step 4:** Move the SQL into the migration and comment each function. Rerun; the schema tests pass.
- [ ] **Step 5: Fix what relied on the old constraint.** `ON CONFLICT DO NOTHING` no longer skips overlapping nights; it now fails the whole statement.
  - In `samples/bookings.ts`, the history insert adds `WHERE NOT EXISTS (…)` for any booking at that stay that overlaps and takes nights, and uses `ON CONFLICT (reference) DO NOTHING`.
  - Test: a sample stay with a demo booking five days ago imports without an error and keeps that booking.
- [ ] **Step 6:** `BookingsStore.cancel` locks the stay before updating, in one `tx`. The existing cancel tests still pass.
- [ ] **Step 7:** In `test/live/double-booking.ts`, add a round where five guests and five owner blocks (`INSERT … 'blocked'` after the same stay lock) go for the same nights. Exactly one wins. Only type-check it; the owner runs it.
- [ ] **Step 8:** `npm test -w api && npm run typecheck -w api`, then commit `feat: record the rooms each booking takes`.

### Task 3: Finished holds are free everywhere

**Files:**
- Create: `api/src/nights.ts`, `api/src/holds.timer.ts`
- Modify: `api/src/bookings.store.ts`, `api/src/app.module.ts`
- Test: `api/test/holds.test.ts`

**Interfaces:**
- Produces: `takesNights(alias: string): string`, the SQL condition "confirmed or blocked, or held with `held_until` null or later than `clock_timestamp()`". `BookingsStore.expireHolds(): Promise<number>`.

- [ ] **Step 1: Write the failing tests.** Hold tests call `app.setToday(todayInIndia())` and use dates counted from it, because hold times follow the real clock. Insert a hold ending one minute ago, and don't run the timer. Then: the stay's `booked` is empty, search with those dates lists it, the quote answers 200 and booking answers 201. With a hold ending in an hour: the nights are in `booked`, search leaves the stay out, booking answers 409.
- [ ] **Step 2:** Run them. Expected: the finished-hold test fails, because `booked` still lists the nights.
- [ ] **Step 3:** Replace `TAKEN` in `booked`, `busyStays` and `taken` with `takesNights("b")`.
- [ ] **Step 4:** `expireHolds()` finds stays with finished holds and, one stay per transaction, locks the stay and marks them `expired`. `HoldsTimer` (`OnModuleInit`, `OnModuleDestroy`) calls it every 60 s with an unref'd timer, logs a failure and carries on. Test `expireHolds()` directly: it returns 1, then 0.
- [ ] **Step 5:** `npm test -w api`, then commit `feat: free the nights of a hold once it ends`.

### Task 4: Create, edit and release blocks and holds

**Files:**
- Create: `api/src/entries.store.ts`, `api/src/changes.controller.ts`, `api/src/changes.guard.ts`
- Modify: `api/src/{types,dto,errors,http.filter,dates,app.module}.ts`
- Test: `api/test/entries.test.ts`

**Interfaces:**
- Produces, in `types.ts`:

```ts
export const BLOCK_REASONS = ["repairs", "own_use", "booked_elsewhere", "other"] as const;
export type BlockReason = (typeof BLOCK_REASONS)[number];
/** own: a booking the owner made from a hold. guest: made on the site, so view-only. */
export type EntryKind = "block" | "hold" | "own" | "guest";
export interface Room { id: string; name: string; sleeps: number }
export interface CalendarEntry extends DateRange {
  reference: string; kind: EntryKind; state: BookingState | "blocked"; guest: string | null;
  /** Null for the whole home. */
  rooms: Room[] | null;
  until: string | null; reason: BlockReason | null;
}
export interface EntryDetail extends CalendarEntry {
  slug: string; stay: string; version: string; phone: string | null; note: string | null; guests: number; total: number;
}
export type Clash = Pick<CalendarEntry, "reference" | "kind" | "guest" | "checkIn" | "checkOut" | "rooms" | "reason">;
```

- `HttpError(statusCode, message, extra?: object)`; the filter adds `extra` to the body.
- `endOfHold(firstNight: string, until: string | undefined, now: Date): Date` in `dates.ts`: 24 hours when omitted, never later than midnight ending the first night's day in India.
- `EntriesStore`: `block(input)`, `hold(input)`, `entry(reference)`, `edit(reference, input)`, `release(reference, version)`, `clashes(input)`. All but `clashes` return `EntryDetail`.
- Routes: `POST blocks`, `POST holds`, `GET entries/:reference`, `PATCH entries/:reference`, `POST entries/:reference/release`, `GET clashes?stay&checkIn&checkOut&rooms&except` (rooms are comma-separated ids; the answer is `{ clashes: Clash[] }`).
- Bodies: `{ stay, rooms?: string[], checkIn, checkOut, note? }`, plus `{ reason }` for blocks or `{ name, phone?, until? }` for holds. Leaving out `rooms` means the whole home. PATCH takes the same without `stay`, plus `version`, and replaces every field.

- [ ] **Step 1: Write the failing safety tests** for `POST blocks`:
  - 403 without the header `x-otla-admin: 1`
  - 403 with the header and any `Origin`
  - 403 with `x-forwarded-for`, or from another computer
  - 404 in production
  - 201 when correct

  `ChangesGuard` runs after `LocalOnlyGuard` and applies to every method except GET.
- [ ] **Step 2: Write the failing behaviour tests:**

```ts
test("a blocked night is closed to guests at once, and open again when released", async () => {
  const block = await post("blocks", { stay: "saltline-house", checkIn: "2027-01-10", checkOut: "2027-01-12", reason: "repairs", note: "Roof" });
  assert.equal(block.statusCode, 201);
  assert.equal((await book("saltline-house", "2027-01-11", "2027-01-13")).statusCode, 409);
  const page = (await app.inject("/api/listings/saltline-house")).body;
  assert.ok(!/repairs|Roof|block/i.test(page));
  const { reference, version } = block.json();
  assert.equal((await post(`entries/${reference}/release`, { version })).statusCode, 201);
  assert.equal((await book("saltline-house", "2027-01-11", "2027-01-13")).statusCode, 201);
});
```

  And:
  - One blocked room gives the guest 409 for the home.
  - Blocking a night a guest booked gives 409 with `clashes[0]` naming the reference, the guest and the dates.
  - Moving a block one day later is allowed over its own old dates (Review Focus 3).
  - Moving it onto someone else is refused and leaves it as it was, rooms included.
  - Changing rooms and dates together works when only the old room is taken on the new dates.
  - An old `version` gives 409 with `latest`.
  - PATCH and release on a guest's booking give 403 "Bookings made by guests can't be changed here yet."
- [ ] **Step 3: Write the failing rule tests:**
  - A first night of yesterday gives 400 "The first night can't be before today.", also after `setToday` moves on (Review Focus 5). An entry under way keeps its first night.
  - A leaving day before today is refused when editing.
  - 366 nights blocked, 31 held, or leaving 731 days ahead give 400.
  - A missing reason or name gives 400.
  - `rooms: []`, another home's room, an archived room, or any room of a whole-only home give 400.
  - A hold's `until` is shortened to the end of the first night's day, and one in the past gives 400.
  - Editing or releasing a finished hold gives 409 "This hold has ended. Make a new one."
- [ ] **Step 4:** Run `npm test -w api`. Expected: the new tests fail with 404.
- [ ] **Step 5: Implement.** Each change is one `tx`: lock the stay, read the entry again, check version and rules, then write. Catch `isOverlap` outside the `tx`, look up `clashes`, and answer 409 "Some of those nights are taken." `version` is `extract(epoch FROM updated_at)::text`. New entries get `guests` 0 and a reference made like a guest booking's; move that into `newReference()` in `bookings.store.ts`.
- [ ] **Step 6:** `npm test -w api && npm run typecheck -w api`, then commit `feat: block and hold dates through the admin API`.

### Task 5: Turn a hold into a booking

**Files:** Modify `api/src/{entries.store,changes.controller,dto}.ts`. Test: `api/test/entries.test.ts`.

**Interfaces:** Produces `EntriesStore.confirm(reference, { version, guests, total })` and `POST entries/:reference/confirm`. PATCH on an `own` entry takes `{ version, rooms?, checkIn, checkOut, name, phone?, note?, guests, total }`.

- [ ] **Step 1: Write the failing tests:**
  - Confirming a room hold and a whole-home hold gives `kind: "own"`, status `confirmed`, the contact's name, and `total` as entered. In the table, `subtotal` equals `total`, `nightly` is `round(total / nights)`, and `cleaning` and `service` are 0.
  - `guests: 0` and a negative or fractional total give 400. A total of 0 is allowed.
  - A hold whose `held_until` has passed gives 409 and stays unconfirmed (Review Focus 2).
  - An own booking can change its dates, rooms, guests, total and contact. Its price columns follow the new total.
  - Releasing it before the first night gives `cancelled` with `cancelled_at` set, and a guest can then book those nights. From the first night on it gives 409 "This stay has started. Bring the leaving day forward instead."
  - A block can't be confirmed (409).
  - The booking isn't in any guest's `/api/bookings`.
- [ ] **Step 2:** Run them (they fail with 404), implement, run them again (they pass).
- [ ] **Step 3:** Commit `feat: turn a hold into a booking`.

### Task 6: A home's rooms

**Files:** Create `api/src/rooms.store.ts`. Modify `api/src/{types,dto,changes.controller,app.module}.ts`. Test: `api/test/rooms.test.ts`.

**Interfaces:**
- Produces: `HomeRooms { slug: string; name: string; sleeps: number; version: string; rooms: Room[] }`, where `rooms` is empty for a whole-only home. `RoomsStore.rooms(slug)` and `RoomsStore.save(slug, { version, rooms: { id?: string; name: string; sleeps: number }[] }, today)`. `GET` and `PUT stays/:slug/rooms`. The order sent is the order kept; a room left out is archived.
- `save` runs inside a transaction it is given, so the samples can use it.

- [ ] **Step 1: Write the failing tests:**
  - From whole-only, two rooms are saved, and the first one keeps the old room's id. One room from whole-only gives 400 "Add at least two rooms, or keep the home whole."
  - A future whole-home booking takes a newly added room too, so blocking that room on those nights gives 409. A past booking gets no new row.
  - Archiving a room with a room-only entry now or later gives 409 with `clashes`. With only whole-home entries it works, and they drop it.
  - Down to one room, the home is whole-only again: `rooms` is empty and the room is called "Whole home".
  - An empty list gives 400.
  - Two names that differ only in capitals give 400. Two rooms can swap names.
  - An old version gives 409 with `latest`. More than 20 rooms, or `sleeps: 0`, give 400.
- [ ] **Step 2:** Run (404), implement, run again. `version` is an md5 of the rooms in use, in order. To allow name swaps, first set the names of the home's rooms to their ids, then to the final names.
- [ ] **Step 3:** Commit `feat: keep a list of rooms for each home`.

### Task 7: Calendar, day, bookings and dashboard reads

**Files:**
- Create: `api/src/calendar.store.ts`
- Modify: `api/src/{admin.store,admin.controller,dto,types,app.module}.ts`, `admin/components/calendar/Timeline.tsx` (only enough to compile)
- Test: `api/test/calendar.test.ts` (move the calendar test here), `api/test/admin.test.ts`

**Interfaces:**
- `GET calendar?from&days&land&home`: `days` 1 to 31, default 7; `home` is a slug, and an unknown one gives an empty list.
- `CalendarStay` gains `rooms: Room[]` (empty for whole-only) and `roomsFree: number[]` (per night; empty for whole-only). `free` counts nights when the whole home is free.
- `GET day?date&land` gives `Day { today, date, arriving, leaving, staying, blocked, holdsEnding: DayEntry[]; freeHomes: { slug, name, place }[]; freeRooms: { slug, name, rooms: Room[] }[] }`, with `DayEntry = CalendarEntry & { slug: string; stay: string }`.
- `AdminBooking` gains `kind: EntryKind`, `released: boolean`, `until: string | null`, `rooms: Room[] | null`. `guest` falls back to `contact_name`.

- [ ] **Step 1: Write the failing calendar tests:**
  - With rooms 1 and 2 of three taken by different entries on one night, `roomsFree` is 1 and `freeByNight` drops by 1, not 2 (Review Focus 1).
  - An entry whose room was later archived still lists that room's name (Review Focus 4).
  - A finished hold isn't listed.
  - `days=31` works; `days=32` and `days=0` give 400.
- [ ] **Step 2: Write the failing day test:** one home for each list. Someone leaving that day isn't in `staying`, and their home is in `freeHomes`. A home with one of three rooms taken is in `freeRooms` with two rooms, not in `freeHomes`. `holdsEnding` goes by India time.
- [ ] **Step 3: Write the failing bookings and dashboard tests:**
  - Holds are listed as `held` with the contact's name, and search finds that name.
  - A released hold is listed under `cancelled` with `released: true`. Released blocks, finished holds and expired ones aren't listed.
  - One confirmed room night in a three-room home counts 1 of 3 nights, and a whole-home night 3 of 3. Blocks count 0. A whole-only home counts as before.
- [ ] **Step 4:** Run (they fail), implement, run again. All existing dashboard tests pass unchanged.
- [ ] **Step 5:** `npm run typecheck`, then commit `feat: show rooms, blocks and holds in the admin reads`.

### Task 8: Sample rooms, blocks and holds

**Files:** Create `api/src/samples/rooms.ts` with `fillSampleRooms(db: Db, today: string): Promise<void>`. Modify `api/src/samples/import.ts` to call it last. Test: `api/test/samples.test.ts`.

- [ ] **Step 1: Write the failing test:** after an import, exactly these six homes have rooms: `saltline-house` 3, `deodar-cottage` 2, `khejri-courtyard` 2, `red-gate-haveli` 2, `sal-forest-lodge` 4, `blue-door-flat` 2. There are at least 3 blocks, 2 holds that haven't ended and 2 confirmed room bookings, all `is_demo` with references starting `SAMPLE-room-`. Room bookings have a price. A second import, also a day later, changes no row counts. A home with a real entry gets no sample rooms or entries.
- [ ] **Step 2:** Implement with `RoomsStore.save`. Pick nights that are free, skip any that aren't, and do nothing once a `SAMPLE-room-` reference exists.
- [ ] **Step 3:** `npm test -w api`, commit `feat: add sample rooms, blocks and holds`, then restart the API on 4230.

### Task 9: The guest page notices closed dates

**Files:** Create `web/lib/taken.ts`, `web/lib/use-fresh.ts`. Modify `web/components/BookingPanel.tsx` (`useBookingState`). Test: `web/test/taken.test.ts`.

**Interfaces:** `datesGone(booked: DateRange[], checkIn: string, checkOut: string): boolean`; with no `checkOut` it checks the first night only. `useFresh(paused: boolean): void` calls `router.refresh()` when the tab is shown again and every 60 s while it's visible.

- [ ] **Step 1: Write the failing tests:** an overlap is gone; a booking that ends on `checkIn` or starts on `checkOut` isn't; no `checkIn` is never gone; a first night alone is gone when that night is taken.
- [ ] **Step 2:** Implement. When `datesGone` turns true, and the guest isn't sending or done, clear the dates and show "Some of those nights have just been taken. Please pick other dates." Pause while sending and once done, so a guest's own new booking never triggers it.
- [ ] **Step 3:** `npm test -w web && npm run typecheck -w web`, then commit `feat: tell guests when their dates have just closed`.

### Task 10: Day, week and month views

**Files:**
- Create: `admin/lib/calendar.ts`, `admin/test/calendar.test.ts`, `admin/components/calendar/{Views,HomePicker,MonthGrid,DayLists}.tsx`
- Modify: `admin/app/calendar/page.tsx`, `admin/components/calendar/Timeline.tsx`, `admin/lib/api.ts`, `admin/package.json` (`tsx` and a `test` script like web's), root `package.json` (`test` includes admin)

**Interfaces:**

```ts
export type View = "day" | "week" | "month";
export const viewOf: (value: string) => View;                     // anything else is "week"
export const periodOf: (view: View, date: string) => { from: string; days: number }; // month: the 1st, and its length
export const step: (view: View, date: string, by: 1 | -1) => string;                 // 31 Jan + 1 month = 1 Feb
export const lanes: (stay: CalendarStay) => { room: Room | null; entries: CalendarEntry[] }[];
/** The nights picked between two clicks, in either order. Null when a night is taken or past. */
export const pick: (stay: CalendarStay, room: Room | null, a: string, b: string, today: string) => DateRange | null;
```

- [ ] **Step 1: Write failing tests** for those five: February in 2028 has 29 days; a step over a year end; `lanes` repeats a whole-home entry in every room; `pick` works backwards and gives a leaving day one after the last night; on the whole-home lane, `pick` is null when any room is taken.
- [ ] **Step 2:** Implement and pass.
- [ ] **Step 3: Build the views** as section 6 of the spec sketches them. The address keeps `view`, `from`, `land`, `home`.
  - Week and month use the timeline. Homes with rooms have a button with `aria-expanded` that shows a row per room; closed, they show "1 of 3" per night. The month opens scrolled to today.
  - Month with a home picked shows the Monday-first grid with a room picker.
  - Day shows the lists, leaving out empty ones.
  - Bars name the hold's person and end time, or the block's reason: Repairs, Own use, Booked elsewhere, Other.
- [ ] **Step 4:** Check in the browser: all three views, a home picked, wide and 375 px, light and dark, no sideways page scroll, no console errors. Then `npm test -w admin && npm run typecheck -w admin`, and commit `feat: add day, week and month calendar views`.

### Task 11: Close dates from the calendar

**Files:**
- Create: `admin/app/changes/[...path]/route.ts`, `admin/lib/changes.ts`, `admin/lib/use-fresh.ts`, `admin/components/calendar/{Desk,EntryForm}.tsx`, `admin/test/changes.test.ts`
- Modify: `admin/components/calendar/{Timeline,MonthGrid,DayLists}.tsx`, `admin/app/calendar/page.tsx`

**Interfaces:**
- `send<T>(method: "GET" | "POST" | "PATCH" | "PUT", path: string, body?: object): Promise<{ ok: true; data: T } | { ok: false; error: string; clashes?: Clash[]; latest?: T }>`
- `mayPass(request: Request): boolean` in `lib/changes.ts`. The host must be `localhost` or `127.0.0.1`, with any port. Every method but GET also needs an `Origin` equal to that host over http, and `content-type: application/json`.
- `Desk` is the client component around the views. It holds the picked nights and which panel is open. `?entry=` opens a block, hold or own booking; `?booking=` stays for guests' bookings.

- [ ] **Step 1: Write failing tests** for `mayPass`: its own page passes; another origin, a missing origin, a text body, or host `evil.example` don't.
- [ ] **Step 2: Build the route.** It passes on only `blocks`, `holds`, `clashes`, `entries/<ref>`, `entries/<ref>/release`, `entries/<ref>/confirm` and `stays/<slug>/rooms`, encodes each part, adds `x-otla-admin: 1`, and answers 404 to anything else. If the API doesn't answer: 503, "The booking API isn't answering. Nothing was changed."
- [ ] **Step 3: Night picking.** Dragging along one row, or clicking the first and last night. By keyboard, one cell per calendar is in the tab order, arrows move, Enter picks, Escape cancels. Taken and past nights can't be picked. On touch, a swipe scrolls and a tap picks.
- [ ] **Step 4: The form.** Block or Hold, home, whole home or rooms, dates, then that kind's fields. Holds offer 2 hours, 24 hours, 3 days or a chosen time, and show the real end. It asks `clashes` 300 ms after the dates or rooms change and lists what is in the way, with links. Blocking or holding a room shows "Guests won't be able to book the whole home on these nights." A failed save keeps what was typed. On `latest`, it offers "Show the newer version".
- [ ] **Step 5: Existing entries.** Edit; Release or Cancel booking, asking once; for holds, Turn into a booking, with guests and total. For a whole home the total starts at nights x nightly price + cleaning, so `EntryDetail` gains `usualTotal: number | null` (null for rooms); add it to the API with a test.
- [ ] **Step 6:** The calendar refreshes when its tab is shown and every 60 s while visible, but not while a panel is open.
- [ ] **Step 7: Check with the guest site beside it.** Run `web` on a free port with `API_URL` set to 4230, stop it afterwards, and undo any change to `web/next-env.d.ts`.
  - Block a night: it's crossed out for guests. Release it and book it as a guest.
  - Hold a room for 2 hours, set `held_until` to the past in the local database, and book the home as a guest.
  - Turn a hold into a booking, then cancel it.
  - Do one block by drag, one by tap at 375 px, one by keyboard.
- [ ] **Step 8:** Tests and typecheck, then commit `feat: block, hold and release dates from the calendar`.

### Task 12: Rooms form and Bookings labels

**Files:** Create `admin/components/calendar/RoomsForm.tsx`. Modify `admin/components/calendar/{Desk,Timeline}.tsx`, `admin/components/bookings/{BookingRows,BookingDetail,State}.tsx`, `admin/components/dashboard/{Capacity,StatCards}.tsx` (both say "Nights booked"), `api/src/{admin.store,types}.ts` (`Dashboard.hasRooms: boolean`).

- [ ] **Step 1:** Each home's name opens its rooms form: add, rename, move up or down, sleeps, archive, save all at once. A whole-only home explains that adding two rooms lets it be sold both ways. A refusal lists the entries in the way, with links.
- [ ] **Step 2:** Bookings shows "Released" for released holds, no guest count for holds, the rooms taken, and for own bookings "Booked by you, payment handled outside Otla" with one "Agreed total" line. Own bookings and holds link to `/calendar?entry=`.
- [ ] **Step 3:** With `hasRooms`, true when a live home has two or more rooms, both dashboard titles say "Room nights booked" instead of "Nights booked". Test both values in `admin.test.ts`.
- [ ] **Step 4:** Check in the browser: add rooms to a whole-only home with a guest booked ahead, see the booking on every room, then archive back to one. Phone and dark mode. Commit `feat: manage rooms and label holds in the admin panel`.

### Task 13: Final check

- [ ] **Step 1:** `npm test`, `npm run typecheck`, then build all three apps. Everything passes.
- [ ] **Step 2:** Time the calendar for 31 days and all homes against the local API. Expected: under 50 ms. Clicking through months feels immediate in the production build.
- [ ] **Step 3:** Read the public responses for listings, one stay and `/api/bookings` with blocks and holds present: no reason, contact or note.
- [ ] **Step 4:** README, Admin panel section: blocking, holding and rooms, and this order for the real site: the owner runs `supabase db push` first, then the new code goes live. The code before this change still works on the new tables; the new code doesn't work on the old ones.
- [ ] **Step 5:** Commit `docs: explain rooms, blocks and holds`.
