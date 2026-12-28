# Stage 1: Database Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move everything the site shows and saves out of code and SQLite into Postgres, with the guest site looking and working as it does now.

**Architecture:** NestJS stays the only thing that talks to the database. SQL files in `supabase/migrations` define schema `app`. A small `Db` interface has two implementations: `pg` for Supabase and PGlite (Postgres running inside Node) for tests and for local work before Supabase is linked. A Postgres exclusion constraint prevents double booking.

**Tech Stack:** NestJS 12 on Fastify, Next.js 16, TypeScript 7, `pg` 8.23, `@electric-sql/pglite` 0.6.4, Supabase Postgres 17, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-28-admin-panel-design.md` (sections 5, 9, 10, 13, 14). Overview: `docs/superpowers/plans/2026-12-28-roadmap.md`.

## Global Constraints

- Node >= 22.18. npm workspaces. No Docker.
- SQL must run on Postgres 17 (Supabase). The local PGlite is Postgres 19, so passing locally doesn't prove that; avoid anything newer than 17.
- Browsers never read or write tables. All app tables are in schema `app`, with row-level security on and no policies.
- Prices are whole rupees, stored as `integer`. Dates are Postgres `date`, always selected as `::text` so no time zone can shift them. "Today" is the date in India.
- Public API routes and response shapes stay the same unless a task says otherwise. Errors keep the `{ error }` shape.
- The design of the guest site doesn't change.
- Never print, log or commit `DATABASE_URL` or any password. The owner fills in `api/.env`; nobody else opens it.
- Before writing Next.js code, read the relevant page in `node_modules/next/dist/docs/`.
- `api/data/otla.db` is kept untouched as a backup.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Keep test commands under a minute: run independent test files at the same time.

**Not in this stage:** Supabase logins, the panel, holds, payments, minimum notice, refunds. Bookings go straight to `confirmed` and stay unpaid, as today.

## Review Focus

1. Two guests book the same nights at the same moment: one gets 201, the other 409, never a 500. (Task 4; against real Supabase in Task 7)
2. A stay is hidden while a guest has a booking there: it leaves search and its page is a 404, but My bookings still shows it. (Task 4)
3. A stay has no reviews yet: the card and page show "New", never "NaN" or "0.0". (Tasks 3 and 6)
4. The database can't be reached: the site shows "We can't reach the booking service right now", and the API doesn't crash. (Task 2)
5. The sample import runs twice, or after someone edited a stay: nothing is duplicated and the edit survives. (Task 3)

## File Structure

| File | Responsibility |
|---|---|
| `supabase/migrations/20261228000001_app_schema.sql` | All stage 1 tables, constraints, row-level security |
| `api/src/db.ts` | `Db` interface, `openPg`, `openLocal`, `isOverlap` |
| `api/src/migrate.ts` | Applies the SQL files to a local PGlite database |
| `api/src/stays.store.ts` | SQL for stays, photos, reviews |
| `api/src/bookings.store.ts` | SQL for bookings |
| `api/src/accounts.store.ts` | SQL for profiles, passwords, sessions (removed in stage 2) |
| `api/src/site.store.ts` | SQL for landing rows, tabs, site text, booking settings |
| `api/src/site.service.ts`, `site.controller.ts` | `GET /api/site` |
| `api/src/samples/{stays,more-stays,photos,towns,site,import}.ts` | Sample content and its importer; only the importer and tests may use these |
| `api/src/import-samples.ts` | Command that imports samples into the configured database |
| `api/test/helpers.ts` | Ready-made test app on a fresh database |
| `api/test/{schema,stays,bookings,accounts,site,samples}.test.ts` | Tests by topic; replace `app.test.ts` |
| `web/lib/rows.ts` | Turns a landing row and the stay list into a link and its stays |

`api/src/store.ts`, `data.ts`, `more-listings.ts`, `photos.ts` and `web/lib/places.ts` are gone by the end.

---

### Task 1: Git and a known-good starting point

**Files:** Modify `.gitignore`

- [ ] **Step 1:** Add `supabase/.temp`, `supabase/.branches` and `!.env.example` to `.gitignore`.
- [ ] **Step 2:** Run `npm test` and `npm run typecheck`. Expected: 15 tests pass, no type errors.
- [ ] **Step 3:** Run `git init -b main`, `git add .`, then `git status --short`. Expected: no `.env`, `api/data`, `node_modules`, `.next` or `supabase/.temp` in the list.
- [ ] **Step 4:** Run `git diff --cached | grep -cE "postgres(ql)?://[^ ]+:[^ ]+@|sb_secret_"`. Expected: `0`. If not, stop and remove the secret.
- [ ] **Step 5:** Commit `chore: start tracking Otla`, then `git switch -c stage-1-database`.

---

### Task 2: Schema and database connection

**Files:**
- Create: `supabase/migrations/20261228000001_app_schema.sql`, `api/src/db.ts`, `api/src/migrate.ts`, `api/test/schema.test.ts`, `api/.env.example`
- Modify: `api/package.json`, `api/src/http.filter.ts`

**Interfaces — Produces:**

```ts
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<T>(work: (db: Db) => Promise<T>): Promise<T>;   // rolls back if work throws
  close(): Promise<void>;
}
export function openPg(url: string): Db;                       // pg Pool, max 10, 5 s connect timeout
export function openLocal(folder?: string): Promise<Db>;       // PGlite + btree_gist, migrated; in memory without a folder
export function isOverlap(error: unknown): boolean;            // code 23P01 and constraint "no_double_booking"
export function isUnreachable(error: unknown): boolean;        // connection refused, reset, timed out, DNS failure, pool timeout, 57P01-57P03
// migrate.ts
export function migrationFiles(): Promise<{ name: string; sql: string }[]>;  // sorted by name
```

- [ ] **Step 1:** Install: `npm i pg -w api` and `npm i -D @types/pg @electric-sql/pglite@0.6.4 -w api`. Load PGlite with a dynamic import inside `openLocal` so production doesn't need it.

- [ ] **Step 2: Write the failing tests** in `api/test/schema.test.ts`. Before each test, open a fresh `openLocal()` as `db` and insert two minimal stays, `stayId` and `otherStayId`:

```ts
const add = (from: string, to: string, status = "confirmed", id = stayId) => db.query(
  "INSERT INTO app.bookings (reference, stay_id, check_in, check_out, status, guests) VALUES (gen_random_uuid()::text, $1, $2, $3, $4, 2)", [id, from, to, status]);

test("overlapping nights are refused, neighbours are not", async () => {
  await add("2027-01-10", "2027-01-13");
  await assert.rejects(add("2027-01-12", "2027-01-15"), isOverlap);
  await add("2027-01-13", "2027-01-15");
  await add("2027-01-08", "2027-01-10");
  await add("2027-01-10", "2027-01-13", "confirmed", otherStayId);
});
test("held and blocked nights count as taken; cancelled and expired don't", async () => {
  await add("2027-02-01", "2027-02-03", "held");
  await assert.rejects(add("2027-02-02", "2027-02-04", "blocked"), isOverlap);
  await add("2027-03-01", "2027-03-03", "cancelled");
  await add("2027-03-01", "2027-03-03", "expired");
  await add("2027-03-01", "2027-03-03");
});
test("every app table has row-level security", async () => {
  assert.deepEqual(await db.query("SELECT relname FROM pg_class WHERE relnamespace = 'app'::regnamespace AND relkind = 'r' AND NOT relrowsecurity"), []);
});
test("a failed transaction leaves nothing behind", async () => {
  await assert.rejects(db.tx(async (t) => { await t.query("INSERT INTO app.landing_rows (id, title, position, kind) VALUES ('x', 'X', 99, 'filter')"); throw new Error("stop"); }));
  assert.equal((await db.query("SELECT 1 FROM app.landing_rows WHERE id = 'x'")).length, 0);
});
test("an unreachable database is recognised", async () => {
  const dead = openPg("postgresql://u:p@127.0.0.1:1/x");
  await assert.rejects(dead.query("SELECT 1"), isUnreachable);
  await dead.close();
});
```

- [ ] **Step 3:** Run `npx tsx --test test/schema.test.ts` in `api`. Expected: FAIL, `db.js` not found.

- [ ] **Step 4: Write the migration.** Start with `CREATE SCHEMA IF NOT EXISTS extensions; CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions; CREATE SCHEMA app; REVOKE ALL ON SCHEMA app FROM PUBLIC;`. `text`, `integer` and `boolean` columns are NOT NULL unless marked "null". Create `bookings` before `reviews`, which refers to it. Tables:

| Table | Columns |
|---|---|
| `profiles` | `id uuid pk default gen_random_uuid()`, `name text`, `email text unique` (lower case), `phone text null`, `blocked boolean default false`, `created_at timestamptz default now()` |
| `passwords` | `profile_id uuid pk → profiles on delete cascade`, `hash text` |
| `sessions` | `token text pk`, `profile_id uuid → profiles on delete cascade`, `expires_at timestamptz` |
| `stays` | `id uuid pk`, `slug text unique check (slug ~ '^[a-z0-9-]+$')`, `name`, `place`, `state`, `kind`, `summary` text, `land text check in the six lands`, `price integer check > 0`, `cleaning integer check >= 0`, `guests integer check between 1 and 20`, `bedrooms`, `beds`, `baths` integer, `arrival_from text`, `arrival_time text`, `about text[]`, `amenities text[]`, `rules text[]`, `host_name text`, `host_since integer`, `host_note text`, `lat double precision null`, `lng double precision null`, `status text default 'draft' check in ('draft','live','hidden')`, `is_demo boolean default false`, `position integer default 0`, `created_at`, `updated_at` |
| `stay_photos` | `id uuid pk`, `stay_id → stays on delete cascade`, `src text`, `alt text check (alt <> '')`, `caption text`, `position integer`, unique (`stay_id`, `position`) deferrable initially deferred |
| `reviews` | `id uuid pk`, `stay_id → stays on delete cascade`, `booking_id uuid null unique → bookings`, `name text`, `month text`, `stars integer check 1..5`, `text text`, `visible boolean default true`, `is_demo boolean default false`, `position integer default 0` |
| `bookings` | `id uuid pk`, `reference text unique`, `stay_id → stays on delete restrict`, `profile_id uuid null → profiles`, `check_in date`, `check_out date`, `guests integer`, `status text check in ('held','confirmed','cancelled','expired','blocked')`, `held_until timestamptz null`, `nightly`, `subtotal`, `cleaning`, `service`, `total` integer default 0, `refund_rule jsonb null`, `cancelled_at timestamptz null`, `is_demo boolean default false`, `created_at`; `check (check_out > check_in)` |
| `landing_rows` | `id text pk`, `title text`, `note text null`, `position integer`, `visible boolean default true`, `kind text check in ('filter','picked')`, `settings jsonb default '{}'` |
| `site_settings` | `key text pk`, `value jsonb` |

On `bookings` add:

```sql
CONSTRAINT no_double_booking EXCLUDE USING gist
  (stay_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
  WHERE (status IN ('held', 'confirmed', 'blocked'))
```

Add indexes on `bookings (profile_id)`, `stay_photos (stay_id)`, `reviews (stay_id)`. End with `ALTER TABLE … ENABLE ROW LEVEL SECURITY` for every table. `admins`, `payments`, `refunds`, `webhook_events`, `admin_log` and the private arrival columns come in the stages that use them.

- [ ] **Step 5:** Implement `db.ts` and `migrate.ts`. `openLocal` records applied file names in `public.local_migrations`, so an on-disk database is only migrated once.
- [ ] **Step 6:** In `HttpFilter`, when `isUnreachable(exception)`, log it and reply 503 with `We can't reach the booking service right now. Please try again in a minute.`
- [ ] **Step 7:** Create `api/.env.example` containing `DATABASE_URL=` and a comment: use the Session pooler string from Supabase, with special characters in the password URL-encoded.
- [ ] **Step 8:** Run the tests from step 3. Expected: 5 pass. Run `npm test`: the 15 old tests still pass.
- [ ] **Step 9:** Commit `feat: add Postgres schema and connection`.

---

### Task 3: Stays come from the database

**Files:**
- Create: `api/src/stays.store.ts`, `api/src/samples/import.ts`, `api/src/samples/towns.ts`, `api/test/helpers.ts`, `api/test/stays.test.ts`, `api/test/samples.test.ts`
- Move with `git mv`: `data.ts` → `samples/stays.ts`, `more-listings.ts` → `samples/more-stays.ts`, `photos.ts` → `samples/photos.ts`
- Modify: `api/src/listings.service.ts`, `listings.controller.ts`, `app.module.ts`, `app.ts`, `main.ts`, `tokens.ts`, `types.ts`, `test/app.test.ts`

**Interfaces**
- Consumes: `Db`, `openLocal` (Task 2)
- Produces:

```ts
// types.ts changes: rating is null when a stay has no visible reviews
interface ListingCard { /* as now */ rating: number | null }
interface ListingDetail { /* as now */ rating: number | null; map: { lat: number; lng: number } | null }

// stays.store.ts
export class StaysStore {
  constructor(db: Db);
  live(): Promise<Listing[]>;                          // status 'live', by position, photos and visible reviews in order
  find(slug: string): Promise<(Listing & { id: string; map: ListingDetail["map"] }) | null>;  // live only
}
// samples/import.ts
export function importSamples(db: Db, today: string, options?: { bookings?: boolean }): Promise<{ stays: number; bookings: number }>; // counts added
// tokens.ts: export const DB = Symbol("DB")
// test/helpers.ts
export async function startApp(): Promise<{ db: Db; inject; setToday(iso: string): void; close(): Promise<void> }>; // samples without sample bookings, today 2027-01-01
```

- `options.bookings` defaults to `true`; `startApp` passes `false`.
- To keep tests quick, `startApp` builds one migrated, filled PGlite per test file and uses PGlite's `clone()` for each test.

- [ ] **Step 1: Write the failing tests.** Move "lists and filters stays", "rejects bad filters", "unknown stay is a 404" and "quotes the price" to `stays.test.ts`, and "sample properties are complete" to `samples.test.ts`, with their assertions unchanged. Add:

```ts
test("draft and hidden stays are invisible", async () => {
  for (const status of ["draft", "hidden"]) {
    await db.query("UPDATE app.stays SET status = $1 WHERE slug = 'saltline-house'", [status]);
    assert.ok(!(await list("")).some((l) => l.slug === "saltline-house"));
    assert.equal((await inject("/api/listings/saltline-house")).statusCode, 404);
    assert.equal((await inject("/api/listings/saltline-house/quote?checkIn=2027-01-10&checkOut=2027-01-13")).statusCode, 404);
  }
});
test("a stay without visible reviews has no rating and sorts last by rating", async () => {
  await db.query("UPDATE app.reviews SET visible = false WHERE stay_id = (SELECT id FROM app.stays WHERE slug = 'saltline-house')");
  const cards = await list("sort=rating");
  assert.deepEqual([cards.at(-1)!.slug, cards.at(-1)!.rating, cards.at(-1)!.reviewCount], ["saltline-house", null, 0]);
});
test("a stay page has its map point", async () => {
  assert.deepEqual((await inject("/api/listings/saltline-house")).json().map, { lat: 15.041, lng: 73.988 });
});
// samples.test.ts
test("importing twice adds nothing and keeps edits", async () => {
  await db.query("UPDATE app.stays SET price = 9999 WHERE slug = 'saltline-house'");
  assert.deepEqual(await importSamples(db, "2027-01-01", { bookings: false }), { stays: 0, bookings: 0 });
  assert.equal((await db.query("SELECT price FROM app.stays WHERE slug = 'saltline-house'"))[0]!.price, 9999);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM app.stay_photos"))[0]!.n, 180);
});
test("sample bookings fill each calendar once", async () => {
  assert.equal((await importSamples(db, "2027-01-01")).bookings, 108);
  assert.equal((await importSamples(db, "2027-01-01")).bookings, 0);
});
```

- [ ] **Step 2:** Run both files. Expected: FAIL, `helpers.js` not found.
- [ ] **Step 3:** Implement `importSamples`. Everything is `is_demo = true`; stays are `live`, with `position` from their place in the list. A stay whose slug exists is skipped with its photos and reviews. Map points come from `samples/towns.ts` (copied from `web/lib/places.ts`). Sample bookings keep today's date pattern and `SAMPLE-` references, and are added only to stays with no bookings.
- [ ] **Step 4:** Implement `StaysStore` and make `ListingsService` async on top of it. Load photos and reviews in one query each, not one per stay. `Listing` responses must not contain the database `id`.
- [ ] **Step 5:** `AppModule.forRoot` and `createNestApp` take `{ db, store, today, secure }`. Until Task 4, `store` (SQLite) still handles bookings and accounts. `main.ts` picks the database:

```ts
// DATABASE_URL set → openPg. Not set, not production → openLocal("api/data/pg") and import samples.
// Not set in production → print "DATABASE_URL is missing. See api/.env.example." and exit with code 1.
```

  Load `api/.env` with Node's `process.loadEnvFile` when the file exists. Samples are never imported automatically into a `DATABASE_URL` database.
- [ ] **Step 6:** Run `stays`, `samples`, `schema` and `app` tests at the same time. Expected: all pass.
- [ ] **Step 7:** Commit `feat: serve stays from Postgres`.

---

### Task 4: Bookings and accounts move to Postgres

**Files:**
- Create: `api/src/bookings.store.ts`, `api/src/accounts.store.ts`, `api/test/bookings.test.ts`, `api/test/accounts.test.ts`
- Modify: `api/src/listings.service.ts`, `accounts.service.ts`, `accounts.controller.ts`, `auth.guard.ts`, `app.module.ts`, `app.ts`, `main.ts`, `tokens.ts`, `types.ts`, `api/package.json`
- Delete: `api/src/store.ts`, `api/test/app.test.ts`

**Interfaces**
- Consumes: `Db`, `isOverlap`, `StaysStore`, `startApp`
- Produces:

```ts
// types.ts: User.id becomes string (uuid)
export class BookingsStore {
  constructor(db: Db);
  book(input: { stayId: string; slug: string; guests: number; user: User; quote: Quote }): Promise<Booking | null>; // null when isOverlap
  booked(stayId: string, from: string): Promise<DateRange[]>;                // held, confirmed, blocked
  busyStays(checkIn: string, checkOut: string): Promise<Set<string>>;        // slugs
  of(userId: string, today: string): Promise<MyBooking[]>;                   // joins stays of any status
  cancel(reference: string, userId: string, today: string): Promise<boolean>;
}
export class AccountsStore {
  constructor(db: Db);
  add(name: string, email: string, hash: string): Promise<User | null>;      // null when the email is used
  findLogin(email: string): Promise<{ user: User; password: string } | null>;
  startSession(userId: string): Promise<string>;
  sessionUser(token: string): Promise<User | null>;
  endSession(token: string): Promise<void>;
}
export const SESSION_DAYS = 30; // now in accounts.store.ts
```

- [ ] **Step 1: Write the failing tests.** Move the remaining tests from `app.test.ts` with their assertions unchanged: four booking tests, three cancelling and privacy tests to `bookings.test.ts`; sign-up, log-in and guessing tests to `accounts.test.ts`. Drop only "seeding fills only never-booked properties", which Task 3 replaced. Add:

```ts
test("simultaneous bookings: exactly one wins", async () => {
  const codes = (await Promise.all(Array.from({ length: 8 }, () => book()))).map((r) => r.statusCode).sort();
  assert.deepEqual(codes, [201, 409, 409, 409, 409, 409, 409, 409]);
});
test("a hidden stay still shows in the guest's own bookings", async () => {
  await book();
  await db.query("UPDATE app.stays SET status = 'hidden' WHERE slug = 'saltline-house'");
  assert.deepEqual((await mine(guest)).map((b) => b.listing.name), ["Saltline House"]);
  assert.equal((await book({ checkIn: "2027-02-01", checkOut: "2027-02-03" })).statusCode, 404);
});
test("a price change doesn't alter an existing booking", async () => {
  await book();
  await db.query("UPDATE app.stays SET price = 1 WHERE slug = 'saltline-house'");
  assert.equal((await mine(guest))[0]!.total, 28116);
});
test("owner-blocked nights can't be booked", async () => {
  await db.query("INSERT INTO app.bookings (reference, stay_id, check_in, check_out, guests, status) SELECT 'BLOCK-1', id, '2027-01-11', '2027-01-12', 0, 'blocked' FROM app.stays WHERE slug = 'saltline-house'");
  assert.equal((await book()).statusCode, 409);
});
```

- [ ] **Step 2:** Run both files. Expected: FAIL on the missing stores.
- [ ] **Step 3:** Implement the stores. `book` inserts status `confirmed` with the whole price breakdown and lets the constraint decide; it doesn't check first. Session tokens are still stored only as SHA-256 hashes. `sessionUser` ignores expired sessions, and `startSession` deletes them.
- [ ] **Step 4:** Switch the services and guard to the new stores, delete `store.ts` and `app.test.ts`, and remove the `store` option and `STORE` token. Leave `api/data/otla.db` alone.
- [ ] **Step 5:** Set the `test` script to `tsx --tsconfig tsconfig.json --test "test/*.test.ts"`, which runs the files at the same time.
- [ ] **Step 6:** Run `npm test` and `npm run typecheck`. Expected: all pass. `grep -rn "node:sqlite" api/src` finds nothing.
- [ ] **Step 7:** Commit `feat: keep bookings and accounts in Postgres`.

---

### Task 5: Landing rows, tabs, text and booking settings

**Files:**
- Create: `api/src/site.store.ts`, `site.service.ts`, `site.controller.ts`, `api/src/samples/site.ts`, `api/test/site.test.ts`
- Modify: `api/src/samples/import.ts`, `listings.service.ts`, `app.module.ts`, `types.ts`

**Interfaces — Produces:**

```ts
export interface RowFilter { land?: Land; state?: string; maxPrice?: number; minGuests?: number; loved?: boolean; limit?: number }
export type LandingRow = { id: string; title: string; note: string | null } &
  ({ kind: "filter"; filter: RowFilter } | { kind: "picked"; slugs: string[] });
export interface SiteContent {
  title: string; description: string;                     // search-engine text
  tabs: { land: Land; label: string }[];                  // visible ones, in order
  rows: LandingRow[];                                     // visible ones, in order
  footer: { bookingSteps: string[]; note: string };
  contact: { email: string; phone: string };              // empty until the owner fills them in
}
export interface BookingSettings { servicePercent: number; maxNights: number }
export class SiteStore { constructor(db: Db); content(): Promise<SiteContent>; booking(): Promise<BookingSettings> }
```

`site_settings` keys: `seo`, `tabs` (each with `visible`), `footer`, `contact`, `booking`. A missing key falls back to the constant `DEFAULT_SITE` in `site.store.ts`, which `samples/site.ts` reuses, so an empty database still gives a working site.

- [ ] **Step 1: Write the failing tests** in `site.test.ts`:

```ts
test("the site content matches today's landing page", async () => {
  const site = (await inject("/api/site")).json() as SiteContent;
  assert.deepEqual(site.rows.map((r) => r.id), ["loved", "coast", "kerala", "rajasthan", "hills", "backwater", "budget", "forest", "desert", "city", "groups"]);
  assert.deepEqual(site.tabs.map((t) => t.label), ["Coast", "Hills", "Desert", "Backwaters", "Forest", "Old city"]);
  assert.deepEqual(site.rows[0], { id: "loved", title: "Homes guests love", note: "Rated 4.8 or higher by the people who stayed", kind: "filter", filter: { loved: true, limit: 12 } });
});
test("hidden rows and tabs are left out and order is respected", async () => {
  await db.query("UPDATE app.landing_rows SET visible = false WHERE id = 'loved'");
  await db.query("UPDATE app.landing_rows SET position = -1 WHERE id = 'groups'");
  const rows = ((await inject("/api/site")).json() as SiteContent).rows.map((r) => r.id);
  assert.equal(rows[0], "groups");
  assert.ok(!rows.includes("loved"));
});
test("an empty database still gives default content", async () => {
  await db.query("DELETE FROM app.site_settings");
  await db.query("DELETE FROM app.landing_rows");
  const res = await inject("/api/site");
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().tabs.length, 6);
  assert.deepEqual(res.json().rows, []);
});
test("service fee and longest stay come from settings", async () => {
  await db.query("INSERT INTO app.site_settings (key, value) VALUES ('booking', '{\"servicePercent\":10,\"maxNights\":5}') ON CONFLICT (key) DO UPDATE SET value = excluded.value");
  assert.equal((await quote("2027-01-10", "2027-01-13")).json().service, 2520);
  assert.equal((await quote("2027-01-10", "2027-01-16")).statusCode, 400);
});
```

- [ ] **Step 2:** Run it. Expected: FAIL, `/api/site` is a 404.
- [ ] **Step 3:** Put today's rows, titles and notes from `rowsOf()` and `landTitles` in `web/app/page.tsx` into `samples/site.ts`; tab labels from `landNames`; footer steps and note and the title and description from `web/app/layout.tsx`. The budget row is `{ maxPrice: 2999 }`; groups is `{ minGuests: 6 }`. `importSamples` adds each row or key only when missing.
- [ ] **Step 4:** Implement the store, service and controller. `ListingsService` uses `booking()` in place of `SERVICE_RATE` (8%) and `MAX_NIGHTS` (30); rounding stays `Math.round`.
- [ ] **Step 5:** Run `npm test`. Expected: all pass.
- [ ] **Step 6:** Commit `feat: serve landing rows and site text from Postgres`.

---

### Task 6: The guest site reads it all from the API

**Files:**
- Create: `web/lib/rows.ts`, `web/test/rows.test.ts`
- Modify: `web/lib/api.ts`, `web/lib/format.ts`, `web/app/page.tsx`, `web/app/layout.tsx`, `web/components/{Header,StayCard,BookingPanel}.tsx`, `web/components/detail/Reviews.tsx`, `web/app/stays/[slug]/page.tsx`, `web/package.json`, root `package.json`
- Delete: `web/lib/places.ts`

**Interfaces**
- Consumes: `SiteContent`, `LandingRow`, `ListingDetail.map`, `rating: number | null`
- Produces:

```ts
export function fillRow(row: LandingRow, stays: ListingCard[]): { href?: string; stays: ListingCard[] };
export const getSite: () => Promise<SiteContent | null>;           // lib/api.ts, wrapped in React cache()
export const ratingText: (rating: number | null) => string;        // "4.8" or "New", in lib/format.ts
```

- [ ] **Step 1: Write the failing tests** in `web/test/rows.test.ts`, with small hand-made cards:

```ts
test("filter rows pick matching stays and link to the same search", () => {
  assert.deepEqual(fillRow(row({ land: "coast" }), stays), { href: "/?land=coast", stays: [coastStay] });
  assert.equal(fillRow(row({ state: "Kerala" }), stays).href, "/?place=Kerala");
  assert.equal(fillRow(row({ maxPrice: 2999 }), stays).href, "/?sort=price-low");
  assert.equal(fillRow(row({ minGuests: 6 }), stays).href, "/?guests=6");
  assert.equal(fillRow(row({ loved: true, limit: 1 }), stays).stays.length, 1);
});
test("picked rows keep the owner's order and skip stays that are gone", () => {
  const picked: LandingRow = { id: "p", title: "P", note: null, kind: "picked", slugs: ["hill", "gone", "coast"] };
  assert.deepEqual(fillRow(picked, stays).stays.map((s) => s.slug), ["hill", "coast"]);
  assert.equal(fillRow(picked, stays).href, undefined);
});
test("a stay without reviews is New, and not loved", () => {
  assert.equal(ratingText(null), "New");
  assert.equal(ratingText(4.75), "4.8");
  assert.equal(isLoved({ rating: null, reviewCount: 0 }), false);
});
```

- [ ] **Step 2:** Add `tsx` to web's dev dependencies and a `test` script `tsx --test "test/*.test.ts"`; the root `test` script runs both workspaces. Run it. Expected: FAIL, `rows.js` not found.
- [ ] **Step 3:** Implement `rows.ts` and the format changes.
- [ ] **Step 4:** `page.tsx` draws `site.rows` through `fillRow`, still skipping empty rows; a row without `href` has a plain heading. `layout.tsx` uses `getSite()` for metadata (through `generateMetadata`), tabs, the footer landscape list, steps and note. `Header` takes `tabs: SiteContent["tabs"]`; each tab keeps the artwork seed of its land's place in `LANDS`. If `getSite()` is `null`, use the current title and leave out the tabs and footer lists.
- [ ] **Step 5:** The stay page uses `stay.map`, and leaves the map section out when it is `null`. `StayCard`, `Reviews` and the stay page use `ratingText`; with no reviews, the review section says `No reviews yet` and has no star bars. `BookingPanel`'s "Stays can be up to 30 nights" becomes the real limit: add `maxNights: number` to `ListingDetail` in the API and pass it through.
- [ ] **Step 6:** Run `npm test`, `npm run typecheck` and `npm run build -w web`. Expected: all pass.
- [ ] **Step 7:** With `npm run dev`, compare with the site before this stage at desktop and phone width: landing rows and tabs, one search, one stay page. Then, in the local database, hide every review of one stay and check its card and page say "New"; put them back. Stop the API and load the landing page: it must show the "can't reach the booking service" message.
- [ ] **Step 8:** Commit `feat: guest site reads its content from the API`.

---

### Task 7: Supabase

**Needs the owner first:** `supabase login` with the account that owns `gdobeiziauiynufdfcgr`, `supabase link --project-ref gdobeiziauiynufdfcgr`, the database password reset, and the Session pooler string in `api/.env`. Tasks 1–6 don't need this.

**Files:**
- Create: `api/src/import-samples.ts`, `api/test/live/double-booking.ts`
- Modify: `api/package.json`, `README.md`, `supabase/config.toml` (only if the linked project's Postgres major version isn't 17)

- [ ] **Step 1:** Look before changing anything: `supabase migration list`, and list the project's existing tables. If there are tables other than Supabase's own, or a schema `app` already exists, **stop and ask the owner**.
- [ ] **Step 2:** Run `supabase db push --dry-run`. Expected: only `20261228000001_app_schema.sql`. Then run `supabase db push`.
- [ ] **Step 3:** In `supabase/config.toml` and the dashboard, confirm `app` isn't among the data API's exposed schemas. With the publishable key, request `/rest/v1/stays` with the header `Accept-Profile: app`. Expected: refused, no rows.
- [ ] **Step 4:** Write `import-samples.ts`: needs `DATABASE_URL`, runs `importSamples(db, todayInIndia())`, prints the two counts and never the connection string. Add script `import-samples`. Run it twice. Expected: `36 stays, 108 bookings`, then `0 stays, 0 bookings`.
- [ ] **Step 5:** Write `test/live/double-booking.ts`, script `test:live`. It adds one temporary hidden stay and one temporary guest, has 20 separate connections call `BookingsStore.book` for the same nights at once, asserts exactly 1 booking and 19 `null`s with no errors, and deletes only those rows in a `finally`. Run it three times. Expected: PASS each time. (Changed after review: the first version copied the table, so it didn't test the real booking code.)
- [ ] **Step 5b:** Encrypted connection. Supabase signs its certificate itself, so give the API Supabase's CA certificate (`sslrootcert` in the URL, or a file in the repo) and keep checking it. Refuse `sslmode=disable` and `sslmode=no-verify` for any address that isn't local. Run `SELECT 1` at start-up and print a clear reason if it fails. Write the certificate step into `api/.env.example` and `README.md`.
- [ ] **Step 6:** Start the site against Supabase. Sign up a test guest, book, see it in My bookings, cancel it, and check the nights are free again. Remove only that test guest and booking afterwards.
- [ ] **Step 7:** Check speed: the landing page's API calls (`/api/listings`, `/api/site`, `/api/places`) should each answer in under 500 ms after the first. If not, find the slow query before moving on.
- [ ] **Step 8:** Update `README.md`: Postgres instead of SQLite, the local fallback, `DATABASE_URL`, `import-samples`, `test:live`, `GET /api/site`, and where samples now live.
- [ ] **Step 9:** Run `npm test`, `npm run typecheck` and `npm run build`. Commit `feat: run on Supabase`.

**Stage 1 is done when** all tests pass, the site looks as it did, and a booking made on it appears in the owner's Supabase project.
