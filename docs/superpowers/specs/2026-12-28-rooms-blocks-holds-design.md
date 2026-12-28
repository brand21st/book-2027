# Rooms, blocked dates and holds: design

Status: approved by the owner on 2026-12-28. Nothing here is built yet.

Labels: **[Owner]** = decided by the owner. **[Call]** = my proposal, open to correction.

Builds on the [admin panel design](2026-12-28-admin-panel-design.md) and the Calendar page already on the `admin-dashboard` branch. Where they differ, this document wins.

## 1. Intent

The owner needs to close dates from the calendar and trust that no guest can book them. Today the database refuses guest bookings on `blocked` and `held` nights, but nothing can create either, a hold never ends, and rooms don't exist as separate things.

**Goals**
- [Owner] Block dates per property and per room, saved through NestJS in the database, and in force on the guest site at once.
- [Owner] Hold dates for someone for a limited time.
- [Owner] Day, week and month views.
- [Owner] A home can be sold whole or room by room. Taking one closes the other.

**It has failed if** a guest gets a night the owner closed, one room is taken twice on the same night, a forgotten hold closes dates forever, or a guest can see why dates are closed or for whom.

**Two stages** [Call, put to the owner without objection]
1. **This document:** rooms in the database, blocks, holds, the three views. Guests still book whole homes only.
2. **Later, with its own design:** a price per room and a room choice on the stay page. The tables here must not need reworking for it.

**Not in stage 1:** guests booking a room; room prices or photos; cancelling or moving bookings made by guests; syncing with Airbnb or other sites; repeating blocks; blocking several homes in one go; admin logins.

## 2. Approaches

| Approach | Trade-off | Result |
|---|---|---|
| Rooms inside homes: every booking, block and hold lists the rooms it takes | Existing bookings must be moved over. One database rule covers every clash | **[Owner] picked** |
| Each room as its own listing, linked to its home | Pages and photos come free, but room-against-home needs extra code, which is where double bookings slip in | Dropped |
| Keep whole homes only | Smallest change | Dropped: the owner sells both ways |

## 3. Data

New migration in `supabase/migrations`, valid on Postgres 17, numbered after `20261229000001`, the newest one on `stage-1-database`.

**`app.rooms`**: id, stay, name, how many it sleeps, order, archived flag. Names are unique within a home among rooms in use.
- Every home has at least one room in use. A home only ever rented whole has a single room named "Whole home", and the panel never shows it as a room. The migration adds one to every existing stay, and creating a stay adds one.
- Two or more rooms in use means the home can be sold both ways.

**`app.booking_rooms`**: booking, room, first night, leaving day, and whether it takes up nights now. It holds the exclusion constraint: one room, no overlapping nights, for rows that take up nights. It replaces the constraint on `app.bookings`, which must go because two rooms may be booked on the same nights. It keeps the name `no_double_booking`, which the code already looks for.

**`app.bookings`** gains:
- `whole_home` (true by default)
- `contact_name`, `contact_phone`, `note` (private to the owner)
- `block_reason`: `repairs`, `own_use`, `booked_elsewhere` or `other`
- `made_by_owner` (false by default), which tells the owner's own bookings from guests' bookings
- `updated_at`
- a new status, `released`, for blocks and holds the owner ends

**The database keeps the two tables in step**, so no code path can forget:
- Adding a booking with `whole_home` adds a row for every room in use.
- Changing its dates or status updates its room rows. `held`, `confirmed` and `blocked` take up nights; `cancelled`, `expired` and `released` don't.
- When a transaction ends, a booking that takes up nights must have at least one room, and all of its rooms must belong to its stay.

**Moving existing data:** every existing booking becomes whole-home. The migration is one transaction and stops if anything clashes. The owner applies it to Supabase with `supabase db push`; the builder never runs it against the real database.

All changes to one home lock its `stays` row first, as guest booking does today, so they queue instead of deadlocking.

## 4. Rules

**Everything**
- Dates mean nights: first night up to the leaving day. Check-out day stays free for the next arrival.
- A new or changed first night can't be before today in India. An entry already under way keeps its first night. The leaving day is at most two years ahead. [Call]
- Nothing is ever overwritten. If any night is taken, the whole request is refused and the panel names what is in the way, with a link to it.

**Blocks**
- Take the whole home or chosen rooms. A reason is required; a note is optional. Up to 365 nights. [Call]
- Can be edited (dates, rooms, reason, note) or released at any time, including while under way.

**Holds**
- Take the whole home or chosen rooms, for a named person, with optional phone and note. Up to the site's longest stay (30 nights today). [Call]
- End at a time the owner picks: 2 hours, 24 hours (the default), 3 days, or a chosen date and time. Never later than the end of the first night's day, India time; a choice that would pass it is shortened, and the form shows the real end time. [Call]
- Can be edited, extended, released, or **turned into a booking**.

**Turning a hold into a booking** [Call, all of it]
- Works for the whole home and for rooms, in one step, so nobody can take the nights in between.
- The owner enters the number of guests (at least 1) and the total price agreed. For a whole home the price starts at nights x nightly price + cleaning, without the 8% service fee, since payment happens outside Otla. For rooms it starts empty, as rooms have no price yet. The agreed total is what gets saved and what counts in "Booking value".
- It becomes `confirmed` under the contact's name, with no guest account and `made_by_owner` set. The panel labels it "Booked by you, payment handled outside Otla".
- The owner can change its dates, rooms, guests, price and contact until the leaving day, under the same clash rules.
- The owner can cancel it before the first night. It becomes `cancelled` and the nights open again. Once it is under way, bring the leaving day forward instead.
- None of this applies to bookings made by guests. Those stay view-only until logins exist.

**A hold ends by itself, without depending on a timer**
- Every read treats a hold past its end time as free, on both the guest site and the panel.
- Every attempt to book, block or hold first marks that home's overdue holds as `expired`, in the same transaction.
- Once a minute the API marks the rest. This is only tidying.
- Turning a hold into a booking after its end time is refused, with an offer to hold again.

**Whole home against rooms**
- The home can be booked whole only when every room in use is free on every night.
- One blocked room therefore closes the home to guests in stage 1, since they can only book it whole. The panel says this before saving: "Guests won't be able to book the whole home on these nights."

**Changing rooms**
- The owner can add, rename, reorder, set how many it sleeps, and archive rooms, from the calendar's home panel.
- Adding a room to a home with whole-home entries now or later gives those entries the new room too, in the same transaction.
- Adding the first real room turns "Whole home" into that room, and asks for at least two rooms in one step.
- Archiving is refused while the room has room-only entries now or later. Whole-home entries simply drop it. The last room can't be archived. Archived rooms can't be brought back in stage 1; add a new one. Going back to one room makes the home whole-only again.

**Two tabs:** an edit to an entry or to a home's rooms is refused if it changed after it was opened, and the panel shows the newer version.

## 5. What guests notice

- Blocked and held nights look the same as booked ones: crossed out, not available. No reason, name or note leaves the admin routes.
- Search, "next free weekend" offers and similar stays leave out closed nights. They read the same data, so this must hold without separate rules.
- An open stay page fetches fresh dates when the guest returns to its tab and once a minute while visible. [Call] If dates they picked have closed, they're told and asked to pick again.
- Pressing Reserve on nights that have just closed gives today's message: "Some of those nights have just been taken. Please pick other dates."
- Public routes and response shapes stay the same.

## 6. The calendar

A Day / Week / Month switch, the landscape filter, a home picker and Today, back and forward buttons. View, date, filter and home are kept in the address. It opens on Week. [Call]

**Week and Month, all homes:** the present timeline, with 7 nights from the chosen day, or a whole calendar month opened at today.

```
                        Mon 28  Tue 29  Wed 30  Thu 31  Fri 1
Saltline House          [Samuel T.      ]       [Sana Q.
v Haveli, 3 rooms        1 of 3  2 of 3  3 of 3  3 of 3  0 of 3
    Courtyard room      [Repairs////////]
    Blue room           [Dev P.  ]              [Whole home: Meera
    Roof room                                   [Whole home: Meera
```

- A home with several rooms opens to show one row per room. Closed, it shows free rooms per night.
- A hold shows its person and when it ends. A block shows its reason.

**Month, one home:** an ordinary month grid, Monday first, with each day showing who is there, held, blocked or free. For homes with rooms, a room picker switches between the whole home and one room.

**Day:** one date in lists: arriving, leaving, staying, blocked, holds ending today, and homes and rooms free tonight.

**Closing dates**
- Drag across free nights in a row, or click the first night and then the last. On a phone, tap first and last. With a keyboard, arrow keys move and Enter picks. Escape cancels.
- Or press **Block or hold** and fill in the form.
- Both open the same side panel: Block or Hold, home, whole home or rooms, dates, then the fields for that kind. It checks for clashes as dates change and always again when saving.
- Clicking a block or hold opens it for editing or releasing. Releasing asks once. Clicking one of the owner's own bookings opens it for editing or cancelling. Clicking a guest's booking opens today's view-only details.
- The calendar fetches changes when its tab regains focus and once a minute while visible, but never while a form is open.

Works at 375 px wide, in light and dark, and without a mouse.

**Other pages**
- Bookings lists holds as "Held" and shows the contact's name. Blocks stay off that page. Released holds are listed under Cancelled as "Released"; expired ones aren't listed.
- "Nights booked" on Today counts room nights, so a home with three rooms counts three a night. Homes without rooms count as now. Only confirmed bookings count, so blocks don't, including `booked_elsewhere`. [Call]

## 7. API

All under `/api/admin`, in NestJS, with the existing `{ error }` shape and wording fit to show the owner.

| Route | Does |
|---|---|
| `GET calendar` | Existing route, with a start date, length, land and home; now returns rooms, blocks and holds |
| `GET day` | The Day lists |
| `POST blocks`, `POST holds` | Create. 409 with the entries in the way |
| `PATCH entries/:reference` | Edit a block, a hold or the owner's own booking |
| `POST entries/:reference/release` | Release a block or hold, or cancel the owner's own booking |
| `POST entries/:reference/confirm` | Turn a hold into a booking, with guests and agreed total |
| `GET`, `PUT stays/:slug/rooms` | Read and save a home's rooms in one step |

A booking made by a guest can't be changed through the `entries` routes.

**Until logins exist** [Owner: this computer only]
- The existing local-only guard covers every route, and none exist in production.
- Changes also need protection from other websites open in the owner's browser. The panel sends changes through its own server, which accepts them only from its own address, and adds a header the API requires on every change. The API refuses changes carrying any other site's origin.

## 8. Samples

Six sample homes with two or more bedrooms get named rooms, with a few sample blocks, holds and room entries, all marked `is_demo`. Importing again changes nothing. Samples never touch homes that have real entries.

## 9. Checks

**Database and API tests**
- Room against room, room against whole home, and whole home against room, for all three statuses; neighbouring dates allowed.
- The migration on a database that already has bookings: nothing lost, all whole-home, clashes still refused.
- A hold one minute past its end is free to search, quote and book, with the minute job switched off.
- A guest gets 409 on a blocked night, on a held night, and when one room is blocked. No admin field appears in any public response.
- Adding and archiving rooms with whole-home and room entries ahead.
- Edits after the entry changed; confirming an expired hold; confirming a room hold; editing and cancelling the owner's own booking, and its nights opening again; guests' bookings refused by `entries` routes.
- Changes refused without the header, from another origin, when passed on, and in production.
- The existing test of simultaneous bookings on real Postgres also covers a guest booking against a block. The owner runs that one.

**By hand, both sites side by side:** block a night and see it crossed out; release it and book it; let a short hold run out and book it; drag, tap and keyboard selection; phone and dark mode.

## 10. Left to the builder

Trigger or function structure, index choices, component structure, exact form layout and wording, the clash-check request, and sample room names. Start by bringing the latest `stage-1-database` into the `admin-dashboard` branch; a trial merge was clean.
