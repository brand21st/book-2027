# Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Otla's landing page around a property card that shows real free dates and the full price, with two new sections and small, calm interactions.

**Architecture:** The API adds an `offer` (dates and full price) to every listing card. The web card shows it and links to the stay page with those dates. New sections are server components that reuse the card; motion is plain CSS.

**Tech Stack:** NestJS 12, Postgres through the `Db` interface (PGlite in tests), Next.js 16, React 19, TypeScript 7, `node:test` through `tsx`.

**Spec:** `docs/superpowers/specs/2026-12-28-landing-page-design.md`

## Global Constraints

- Start only when stage 1 (database) **and** the filter page (`Results.tsx`, `StayRow.tsx`, `lib/filters.ts`) are finished and merged, never at the same time: both change `page.tsx`, `StayCard.tsx` and `listings.service.ts`. This plan uses the names in `2026-12-28-stage-1-database.md`; if the finished code differs, follow the code.
- Browsers never read tables. SQL must run on Postgres 17.
- Before writing Next.js code, read the relevant page in `node_modules/next/dist/docs/`.
- No new runtime dependencies. No animation library.
- Colours come from the variables in `globals.css`. Fonts stay as they are.
- Text contrast at least 4.5:1. New tap targets at least 44×44 px.
- The main price on cards and search rows always includes cleaning and service fees.
- Copy: never "free cancellation", "nothing is charged", countdowns or scarcity claims.
- Everything must be readable with animation off, and still with `prefers-reduced-motion: reduce`.
- Port 3100/4100 may already be served by another session. Use that server; don't stop it.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. A stay is booked on all of the next 8 weekends: the card still shows a two-night price, without dates, and its link has none. (Tasks 1 and 2)
2. A weekend crosses a month or year end: "30 Jan to 1 Feb", never "30 to 1 Jan". (Task 2)
3. Browser storage is blocked: the heart stays empty and the message says it couldn't save. (Task 3)
4. Few or no stays match: the weekend row disappears below 4 stays, and the price section copes without a loved stay. (Task 4)
5. The next photo is pressed quickly on a slow connection, or a stay has one photo: never a blank card. (Task 3)

## File Structure

| File | Responsibility |
|---|---|
| `api/src/dates.ts` | Adds `nextWeekends` |
| `api/src/types.ts`, `api/src/listings.service.ts` | `Price`, `Offer`; an offer on every card |
| `api/src/bookings.store.ts` | Adds `taken`: all taken nights in a period, in one query |
| `supabase/migrations/20261229000001_budget_row_note.sql` | Explains the budget row's nightly rate |
| `web/lib/format.ts` | Adds `dateRange` |
| `web/lib/offer.ts` | Card link, weekend row, stay for the price section |
| `web/lib/saved.ts` | `flip`, which reports what happened |
| `web/lib/toast.ts`, `web/components/Toast.tsx` | One short message at a time |
| `web/components/StayCard.tsx`, `CardPhotos.tsx`, `SaveButton.tsx` | The card and its interactions |
| `web/components/StayRow.tsx`, `Results.tsx`, `web/lib/filters.ts` | Same full price and dates in search results |
| `web/components/Intro.tsx`, `PriceSteps.tsx`, `web/app/home.css` | New sections and their styles |
| `web/test/{offer,saved}.test.ts` | Tests for the web helpers |

---

### Task 1: Every card carries an offer

**Files:**
- Modify: `api/src/dates.ts`, `api/src/types.ts`, `api/src/bookings.store.ts`, `api/src/listings.service.ts`, `README.md`
- Create: `api/test/offers.test.ts`
- Test: also `api/test/stays.test.ts`

**Interfaces**
- Consumes from stage 1: `startApp()`, `BookingsStore`, `BookingSettings.servicePercent`
- Produces:

```ts
// types.ts
export type Price = Omit<Quote, "checkIn" | "checkOut">;
export interface Offer extends Price { checkIn: string | null; checkOut: string | null }  // both set or both null
export interface ListingCard /* as now */ { offer: Offer }
// dates.ts: Friday to Sunday, first Friday strictly after today
export const nextWeekends: (today: string, count: number) => DateRange[];
// bookings.store.ts: held, confirmed and blocked nights that touch the period
taken(from: string, to: string): Promise<(DateRange & { slug: string })[]>;
```

- [ ] **Step 1:** Work in a separate Git worktree on branch `landing-page`, cut from the finished `stage-1-database`, which also holds the filter page. (Changed on 2026-12-28: stage 1's remaining task only moves the data to Supabase.) Run `npm test` and `npm run typecheck`. Expected: all pass. Otherwise stop and tell the owner.

- [ ] **Step 2: Write the failing tests** in `api/test/offers.test.ts`, on a fresh `startApp()` each time. Its clock is 2027-01-01, a Friday, and it has no sample bookings.

```ts
const card = async (query = "") => ((await inject(`/api/listings?${query}`)).json().listings as ListingCard[]).find((l) => l.slug === "saltline-house")!;
const block = (from: string, to: string) => db.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status) SELECT gen_random_uuid()::text, id, $1, $2, 0, 'blocked' FROM app.stays WHERE slug = 'saltline-house'", [from, to]);

test("cards offer the next free weekend at the full price", async () => {
  assert.deepEqual((await card()).offer, { checkIn: "2027-01-08", checkOut: "2027-01-10", nights: 2, nightly: 8400, subtotal: 16800, cleaning: 900, service: 1344, total: 19044 });
  await block("2027-01-10", "2027-01-12");  // starts on check-out day: no clash
  assert.equal((await card()).offer.checkIn, "2027-01-08");
  await block("2027-01-09", "2027-01-10");
  assert.equal((await card()).offer.checkIn, "2027-01-15");
});
test("cards offer the searched dates", async () => {
  const { offer } = await card("checkIn=2027-01-10&checkOut=2027-01-13");
  assert.deepEqual([offer.checkIn, offer.checkOut, offer.total], ["2027-01-10", "2027-01-13", 28116]);
});
test("a stay with no free weekend keeps a price without dates", async () => {
  await block("2027-01-05", "2027-03-01");
  const { offer } = await card();
  assert.deepEqual([offer.checkIn, offer.checkOut, offer.total], [null, null, 19044]);
});
test("similar stays have offers", async () => {
  const { similar } = (await inject("/api/listings/saltline-house")).json();
  assert.ok(similar.every((l: ListingCard) => l.offer.total > 0));
});
```

In `stays.test.ts`, "lists and filters stays" compares `l.offer.total` instead of `l.price` for `sort=price-low`; add the reverse check for `sort=price-high`.

- [ ] **Step 3:** Run `npm test -w api`. Expected: the new tests FAIL (`offer` is undefined).
- [ ] **Step 4:** Implement. One private function does the price arithmetic for both `quote` and offers, with the service percentage from settings. For cards without dates, call `taken` once for the whole 8 weeks, then give each stay its first free weekend. `list` and `detail` share this. Price sorting uses `offer.total`.
- [ ] **Step 5:** Run `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 6:** In `README.md`, say that `GET /api/listings` returns an `offer` per stay: its next free weekend, or the searched dates, with the full price. Commit `feat: offer free dates and a full price on every card`.

---

### Task 2: The new card

**Files:**
- Create: `web/lib/offer.ts`, `web/test/offer.test.ts`
- Modify: `web/lib/format.ts`, `web/components/StayCard.tsx`, `web/components/StayPhoto.tsx`, `web/components/CardPhotos.tsx`, `web/components/Gallery.tsx`, `web/components/StayRow.tsx`, `web/components/Results.tsx`, `web/components/FilterPanel.tsx`, `web/lib/filters.ts`, `web/app/page.tsx`, `web/app/globals.css`, `api/src/samples/site.ts`
- Create: `supabase/migrations/20261229000001_budget_row_note.sql`

**Interfaces**
- Consumes: `ListingCard.offer` (Task 1); `ratingText`, `isLoved`, `fillRow` from stage 1
- Produces:

```ts
export const dateRange: (from: string, to: string, long?: boolean) => string;  // format.ts; long gives full month names
export function cardHref(stay: Pick<ListingCard, "slug" | "offer">, guests?: string): string;  // offer.ts
// StayCard props: { stay: ListingCard; guests?: string; badge?: boolean /* true */; preload?: boolean /* false */ }
// StayPhoto and CardPhotos: `preload?: boolean`; replaces StayPhoto's `priority`, deprecated in Next 16
```

- [ ] **Step 1: Write the failing tests** in `web/test/offer.test.ts`. `stay(slug, checkIn, checkOut, extra = {})` builds a minimal card.

```ts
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
  const a = stay("a", null, null, { price: 100, offer: { total: 900 } }), b = stay("b", null, null, { price: 200, offer: { total: 500 } });
  assert.deepEqual(sorted([a, b], "price-low").map((s) => s.slug), ["b", "a"]);
  assert.deepEqual(sorted([a, b], "price-high").map((s) => s.slug), ["a", "b"]);
});
```

- [ ] **Step 2:** Run `npm test -w web`. Expected: FAIL, `offer` module not found.
- [ ] **Step 3:** Implement the helpers, then the card. Under the photo, in this order:
  1. A `.card-top` line: the `h3` link (truncates) and the rating (never truncates), as `★ 4.7 (3)`. Screen readers get "Rated 4.7 from 3 reviews". With no reviews it is just `New`.
  2. `{kind} in {place}`
  3. `Sleeps {guests} · {plural(bedrooms, "bedroom")}`
  4. `.card-price`: `<strong>₹19,044</strong> for 2 nights`, the `strong` in `--ink`, 1rem, weight 600.
  5. `dateRange(...)`; left out when the offer has no dates.
- [ ] **Step 4:** Replace `StayCard`'s `query` prop with `guests` everywhere it is used. In `page.tsx`, pass `badge={false}` in rows whose filter has `loved: true`; preload the photos of the first row's first two cards. The landing page's note about fees becomes `Prices include cleaning and service fees.` The budget row gets the note `Nightly rate, before cleaning and service fees` in `samples/site.ts`, and in the migration for databases that already have the row: `UPDATE app.landing_rows SET note = '…' WHERE id = 'budget' AND note IS NULL;`. The owner applies it to Supabase the same way as stage 1's.
- [ ] **Step 5:** Search results: `sorted` in `lib/filters.ts` uses `offer.total` for both price orders. `StayRow` shows `<strong>₹19,044</strong> for 2 nights`, then the date range if there is one, then `₹8,400 a night before fees` in small text; both its links use `cardHref`, keeping `#reserve` on Reserve. The note in `Results` becomes `Prices include cleaning and service fees.` The price filter still works on `price`; its label says `Price a night, before fees`.
- [ ] **Step 6:** In `globals.css`, set `--cols` to 5, 4 (≤1240 px), 3 (≤1000 px) and 1.6 (≤760 px), and the `.cards` minimum to 240 px (150 px on phones). Update `sizes` in `CardPhotos` to match: `(max-width: 760px) 60vw, 300px`.
- [ ] **Step 7:** Run `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 8:** In the browser at 1440 and 375 px, check the landing page, a search with and without dates, each price order, `/saved` and a stay page's "More stays like this". Expected: no overlap of badge and heart, no sideways page scroll, and clicking a card opens the booking panel with the card's dates and the **same total**.
- [ ] **Step 9:** Commit `feat: show full price and free dates on stay cards`.

---

### Task 3: Card interactions

**Files:**
- Create: `web/lib/toast.ts`, `web/components/Toast.tsx`, `web/test/saved.test.ts`
- Modify: `web/lib/saved.ts`, `web/components/SaveButton.tsx`, `web/components/CardPhotos.tsx`, `web/app/layout.tsx`, `web/app/globals.css`

**Interfaces — Produces:**

```ts
export function flip(slug: string): "saved" | "removed" | "failed";  // saved.ts; useSaved().toggle becomes this
export interface Message { text: string; link?: { label: string; href: string }; undo?: () => void }
export function say(message: Message): void;                          // toast.ts; replaces any message on show
export function useMessage(): (Message & { id: number }) | null;
```

- [ ] **Step 1: Write the failing test** in `web/test/saved.test.ts`. Define `globalThis.localStorage` with `Object.defineProperty`.

```ts
test("saving reports what happened", () => {
  useStorage(new Map());
  assert.equal(flip("a"), "saved");
  assert.equal(flip("b"), "saved");
  assert.equal(flip("a"), "removed");
  assert.equal(localStorage.getItem("otla_saved"), "b");
});
test("blocked storage is reported, not hidden", () => {
  blockStorage();  // getItem and setItem throw
  assert.equal(flip("a"), "failed");
});
```

- [ ] **Step 2:** Run `npm test -w web`. Expected: FAIL, `flip` is not exported.
- [ ] **Step 3:** Implement `flip`, `toast.ts` (same store pattern as `saved.ts`) and `Toast`, placed once in `layout.tsx` after the footer. `Toast` keeps an always-present `role="status"` box, bottom centre, above the phone's safe area. A message leaves after 5 s; the timer waits while it is hovered or has focus.
- [ ] **Step 4:** `SaveButton` messages: `Saved in this browser` with link `View saved`; `Removed from saved` with an `Undo` button; `Your browser is blocking storage, so we couldn't save this.` On "saved" only, add class `pop` to the button and remove it on `animationend`, so hearts don't pop on page load.
- [ ] **Step 5:** `CardPhotos`: keep every photo that has been shown mounted and stacked, with only the current one at full opacity. On `pointerenter` or focus, also mount the next one, invisible. Follow the same idea as `RowPhotos` in `StayRow.tsx`. The previous photo stays visible until the new one's `onLoad` fires, and rapid presses always end on the last photo chosen. Photos nobody asked for are still not loaded.
- [ ] **Step 6:** Add the CSS with the times from section 5 of the spec. Animate only `transform` and `opacity`. Hover growth goes inside `@media (hover: hover)`. The reduced-motion rule becomes `* { transition: none !important; animation: none !important; }`; make sure `pop` is still removed when no `animationend` fires.
- [ ] **Step 7:** Run `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 8:** In the browser: save, undo, open Saved from the message, all by keyboard too. Press next photo five times quickly with the network slowed; the card is never blank. Check a card with one photo has no arrows. Repeat once with reduced motion on: nothing moves, everything still works.
- [ ] **Step 9:** Commit `feat: add feedback to saving and photo browsing`.

---

### Task 4: New sections

**Files:**
- Create: `web/components/Intro.tsx`, `web/components/PriceSteps.tsx`, `web/app/home.css`
- Modify: `web/lib/offer.ts`, `web/test/offer.test.ts`, `web/app/page.tsx`

**Interfaces**
- Consumes: `StayCard`, `cardHref`, `dateRange` (Task 2); `site.rows` and `fillRow` from stage 1
- Produces:

```ts
export function weekendRow(stays: ListingCard[]): { title: string; href: string; stays: ListingCard[] } | null;
export function exampleStay(stays: ListingCard[]): ListingCard | undefined;  // first loved stay with dates, else first with dates, else first
// Intro({ count }: { count: number }): JSX    PriceSteps({ stay }: { stay: ListingCard }): JSX
```

- [ ] **Step 1: Write the failing tests** in `web/test/offer.test.ts`. `on(n, from, to)` makes `n` stays with that offer.

```ts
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
```

- [ ] **Step 2:** Run `npm test -w web`. Expected: FAIL, `weekendRow` is not exported. Implement both; run again. Expected: PASS.
- [ ] **Step 3:** `Intro`: the page's `h1` (replacing the hidden one) and a list of three facts with the icons `calendar`, `check` and `home`, using the exact copy in spec section 3. The `h1` uses `--display`, weight 800, `clamp(1.75rem, 3.4vw, 2.5rem)`. Facts sit in one line under it on desktop and stack on phones. The filter page's `Filter all … stays` link moves here, at the right on desktop and below the facts on phones.
- [ ] **Step 4:** `PriceSteps`: heading `The price on the card is the whole price`, text `Cleaning and service fees are already in it. Here is how {name} adds up.`, the stay's own `StayCard`, and a `dl` of four steps:

| Step | Label | Value | Width |
|---|---|---|---|
| 1 | `2 nights at ₹8,400` | `subtotal` | 55% |
| 2 | `Cleaning` | `+ cleaning` | 70% |
| 3 | `Service fee` | `+ service` | 85% |
| 4 | `Total, as on the card` | `total` | 100%, `--indigo` with white text |

  Steps touch each other and are centred, like the logo; the first three use tints of indigo made with `color-mix`. Below them, a `.button` link `See {name}` to `cardHref(stay)`. On phones the card comes first and the steps are 79%, 86%, 93% and 100% wide, with .875rem text (total 1rem), `.8rem` side padding and `white-space: nowrap`. This was tested in the mockup at 375 px: every label fits and each step stays wider than the one above.
- [ ] **Step 5:** Motion for the steps, inside `@media (prefers-reduced-motion: no-preference)` and `@supports (animation-timeline: view())`, so unsupported browsers simply show the finished stairs:

```css
.step { animation: step-in both linear; animation-timeline: view(); animation-range: entry calc(var(--i) * 12%) entry calc(60% + var(--i) * 12%); }
@keyframes step-in { from { opacity: 0; transform: translateY(16px); } }
```

- [ ] **Step 6:** Put the page together in the order of spec section 3: the weekend row after the first row from the database, `PriceSteps` after the second. Position decides, not row names, because the owner will be able to reorder and hide rows. With fewer rows, they go at the end. With no stays at all, show only `Intro` and the existing notice style with `No homes are listed yet. Please check back soon.`
- [ ] **Step 7:** Run `npm test`, `npm run typecheck` and `npm run build -w web`. Expected: all pass.
- [ ] **Step 8:** In the browser, check 1440×900, 768 and 375×812. Expected: the first row's prices are visible without scrolling at 1440×900 and 375×812; no sideways page scroll; one `h1`; headings in order; the four values add up; all steps fully visible once the section is on screen, and with reduced motion on.
- [ ] **Step 9:** Commit `feat: add intro, weekend row and price steps to the landing page`.

**Done when** a visitor can open the landing page, see a full price and free dates on every card that has them, click one, and find the same dates and total in the booking panel.
