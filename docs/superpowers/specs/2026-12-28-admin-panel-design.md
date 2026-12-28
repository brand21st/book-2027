# Otla admin panel, Supabase and payments: design

Status: approved by the owner on 2026-12-28. Nothing here is built yet.

Labels: **[Owner]** = decided by the owner. **[Call]** = my proposal, open to correction.

## 1. Intent

Otla is becoming a real booking business. Today every stay, photo, review and landing row is written in code, bookings sit in a local SQLite file, and no money is taken. The owner needs to run the whole site from one private panel without touching code.

**Goals**
- The owner manages stays, photos, prices, dates, bookings, refunds, guests, reviews and site content from the panel. [Owner: "control whole website"]
- Guests pay in full online, and no night is ever sold twice.
- Data lives in the owner's Supabase project.

**Non-goals**
- Other admins, staff roles or host logins. [Owner: only me as admin]
- Paying out to property owners, GST invoices, coupons, guest-to-host chat, seasonal prices, a mobile app. [Call]
- Changing layout, colours or fonts from the panel. Content is editable; design stays in code. [Call]
- Choosing a host and going live. That is a separate step after this build. [Call]

**It has failed if** two guests pay for the same night, a guest reaches admin data, money moves without a record, or invented homes or reviews are sold as real.

**Assumptions to confirm**
- The owner owns or manages every stay and keeps all the money. Paying other hosts would need a different Razorpay product and a new design.
- The price shown is the final price. Tax treatment is for the owner and their accountant.

## 2. Approaches

| Approach | Trade-off | Result |
|---|---|---|
| Separate Next.js + shadcn/ui admin app, using NestJS for everything | One more app to run; one place for all rules; admin code stays out of the guest site | **Going ahead.** Recommended to the owner, who raised no objection |
| Admin pages inside the guest site | One app fewer; guest and admin code and logins mix | Dropped |
| Admin app straight to Supabase | Fast start; booking and money rules end up in two places | Dropped |

Logins: Supabase Auth [Owner], instead of keeping the current home-made logins.

## 3. Shape

```
web/   guest site  :3100 ─┐
                          ├─> api/ NestJS :4100 ─> Supabase Postgres + Storage
admin/ panel       :3200 ─┘         │
   (both sign in with               └─> Razorpay, email (SMTP)
    Supabase Auth)
```

- `admin/` is a new npm workspace: Next.js App Router, Tailwind, shadcn/ui.
- Browsers never read or write tables directly. App tables live in a Postgres schema named `app`, which is not exposed through Supabase's data API. Row-level security is also on, with no public policies.
- NestJS connects using the session pooler string in `DATABASE_URL`, because the direct address is IPv6 only and is unreachable from the owner's computer.
- Schema changes are SQL files in `supabase/migrations`.
- The public API keeps its current routes and response shapes unless this document changes them.

## 4. Logins

- Both Next apps use Supabase's server-side package with httpOnly cookies. Sign-in happens on the Next server.
- Each app's `/api/*` rewrite becomes a server route that forwards the call to NestJS with the access token as a Bearer header. NestJS verifies the token's signature, expiry and issuer against the project's published keys.
- State-changing calls are accepted only from the app's own origin.
- **Guests:** sign up with name, email and password; confirm the email before booking; reset by email. After signing in they return to the stay and dates they had chosen.
- **Admin:** the account's user id is in `app.admins`, added once by a command run on the owner's computer. There is no sign-up on the panel.
- Every `/api/admin/*` route requires that id **and** a token showing two-step login was completed (`aal2`). First login forces authenticator-app setup. The panel suggests adding a second authenticator as a backup.
- **Existing guests:** none. The local database was checked on 2026-12-28: no accounts, and all 108 bookings are samples. Nothing is imported from SQLite; its file is kept as a backup. If a real account appears before the switch, that guest signs up again.

## 5. Data

All in schema `app`. Prices are whole rupees; conversion to paise happens only where the code calls Razorpay. Dates are plain dates; "today" is always the date in India.

| Table | Holds |
|---|---|
| `profiles` | User id, name, email, phone, blocked flag |
| `admins` | Admin user id |
| `stays` | Everything in today's `Listing` except photos and reviews, plus approximate map point, private arrival details, status (`draft`, `live`, `hidden`) and `is_demo` |
| `stay_photos` | Stay, file path or outside URL, alt text, caption, order. The first is the cover |
| `reviews` | Stay, booking (empty for demo), guest name, stars, text, visible flag, `is_demo` |
| `bookings` | Reference, stay, guest, dates, guest count, status, hold expiry, price breakdown and refund rule as they were at booking |
| `payments` | Booking, Razorpay order and payment ids, amount, status, test or live |
| `refunds` | Booking, payment, amount, reason, status, Razorpay refund id, fixed retry key |
| `webhook_events` | Razorpay event id, so repeats are ignored |
| `landing_rows` | Title, note, order, visible flag, type (automatic filter or hand-picked), settings |
| `site_settings` | Site text, contact details, service fee, longest stay, refund rule |
| `admin_log` | What the admin changed, when, before and after |

**No double booking.** A Postgres exclusion constraint on stay plus date range covers rows whose status is `held`, `confirmed` or `blocked`. Dates the owner blocks are rows in `bookings` with status `blocked` and no guest, so one constraint protects everything. Check-out day stays free for the next check-in.

**Booking statuses:** `held` → `confirmed` → `cancelled`; or `held` → `expired`. "Upcoming", "current" and "past" are worked out from the dates.

**Private arrival details.** Each stay has a street address, exact map link, check-in and check-out times, directions and a contact number. [Call] Only the times are public. The rest goes solely to the owner and to guests with a confirmed booking, in the email and My bookings. The public map stays approximate. Guests give a phone number when they first book, so the owner can reach them.

Stays with bookings can be hidden but not deleted. A stay's web address is fixed once it has been live.

## 6. Booking and paying [Owner: full payment through Razorpay]

The earliest check-in is tomorrow; same-day booking is off, and the owner can change the minimum notice in Settings. [Call] If same-day is turned on, those bookings say "no refund" before payment.

1. Guest presses **Pay and book**. The API works out the price itself, first expires any overdue holds on those nights, saves a `held` booking for 15 minutes and creates a Razorpay order.
2. Razorpay's checkout opens on the page. Card and UPI details never touch Otla.
3. The booking becomes `confirmed` only when the API has checked Razorpay's signature and that the amount, currency and order match. Either the browser's return or Razorpay's webhook can do this; whichever arrives second changes nothing.
4. The guest sees the confirmation and gets an email. The owner gets an email too.

- **Guest closes the window:** the dates free up when the hold ends. They can resume paying from My bookings until then. A guest can have at most three holds at once.
- **Missed messages:** once a minute the API asks Razorpay about unpaid holds, including once more before expiring them. This also makes local testing work without a public address.
- **Money arrives after the hold ended:** if the nights are still free, the booking is confirmed. If not, a full refund waits for approval like any other, marked urgent, and both the guest and the owner are emailed.

## 7. Cancelling and refunds [Owner: two-step rule]

| Guest cancels (India date) | Refund |
|---|---|
| 5 or more days before check-in | 100% of the amount paid |
| 4 days to 1 day before check-in | 50% of the amount paid, rounded up to a whole rupee |
| On check-in day or later | Can't cancel online |

- Percentages apply to the full total, including cleaning and service fee. [Call]
- A booking made fewer than 5 days ahead starts at 50%. The booking panel says so before payment. [Call]
- The exact last full-refund date appears before payment, in the email and in My bookings. All current "free to cancel until the day before" and "nothing is charged" wording is replaced.
- Cancelling frees the nights at once and creates a refund marked **waiting for approval**. The guest is told the amount and that it is being processed.
- The owner approves it in the panel. Only then does the API call Razorpay, using the refund's fixed retry key so pressing twice can't pay twice. Normal speed is used, which Razorpay lists as 5–7 working days.
- Refund statuses: `waiting` → `sending` → `sent` or `failed`. A failed refund shows its reason and a retry button.
- **No refund is ever sent without the owner pressing a button.** The owner can raise a waiting refund but not reject it or go below the rule, because the guest has been told the amount.
- **Owner cancels before check-in:** always a full refund. One confirmation covers both the cancellation and the refund. **Owner ends a stay already under way:** the owner picks the amount and the remaining nights free up.
- **Goodwill refunds:** the owner can refund any amount at any time without cancelling, up to what's left. Total refunds can never exceed the amount paid; the database lock on the payment row enforces this.
- Each booking keeps the rule it was made under. Rule changes affect new bookings only.
- Bookings made before payments exist were never charged, so cancelling them creates no refund.

## 8. The panel

```
┌────────────┬──────────────────────────────────────────┐
│ Otla admin │ Today                                    │
│            │ Arriving 2   Leaving 1   Refunds to do 1 │
│ Today      │                                          │
│ Bookings   │ Refunds waiting                          │
│ Calendar   │ OT-4F2A  Saltline House  ₹9,522 [Review] │
│ Stays      │                                          │
│ Guests     │ Arriving next                            │
│ Reviews    │ 29 Dec   The Net Loft    2 guests        │
│ Website    │                                          │
│ Settings   │ This month: received, refunded, net      │
└────────────┴──────────────────────────────────────────┘
```

- **Today:** arrivals, departures, refunds waiting, failed or urgent items, money received and refunded this month.
- **Bookings:** search by reference, guest or stay; filter by status and dates; full detail with payment history; cancel; refund; download as CSV.
- **Calendar:** one row per stay, with booked, held and blocked nights. Block or free dates. Blocking booked nights is refused with the booking shown.
- **Stays:** create, edit, preview, publish, hide. Drag photos to reorder; upload JPEG, PNG or WebP up to 10 MB; alt text required. Publishing needs the main fields and at least one photo; the public page adapts to fewer than five.
- **Guests:** contact details and booking history. Blocking stops new bookings but leaves existing ones alone.
- **Reviews:** show or hide. The owner can't write or edit a guest's words. [Call]
- **Website:** landing rows (order, title, note, automatic filter or hand-picked stays, visible), header tabs (rename, reorder, hide; the six landscapes stay fixed), footer text, search-engine title and description, contact details, and the Terms, Privacy and Refunds pages.
- **Settings:** service fee (starts at 8%), longest stay (30 nights), minimum notice, refund rule (the days and the percentage; always two steps), password, two-step login, activity log.

Works on phone and desktop. Risky actions ask for confirmation and state the amount or effect. Changes appear on the guest site on the next page load. If two tabs edit the same item, the older save is refused rather than overwriting.

## 9. Changes to the guest site

- New: Pay and book, resume payment, email confirmation, forgotten password, policy pages, and a review form in My bookings for guests whose stay has ended (one per booking).
- Stays without reviews show "New" instead of a rating.
- Landing rows, tabs and footer come from the API. The look stays as it is now.

## 10. Sample content

The 36 invented stays, their reviews and photos are imported with `is_demo` set, so the site and panel aren't empty during the build. **With live Razorpay keys, demo stays and demo reviews are never shown or bookable.** A panel button hides them all earlier. Test payments and the bookings made with them are cleared by a launch step that lists what will go and asks first, so they can't block real nights or count as income. This one Supabase project is used for building and then for the live site. [Call] Before launch the owner adds their real stays and supplies the policy text; the panel shows a launch checklist.

## 11. Email

NestJS sends booking emails over SMTP, and Supabase Auth uses the same SMTP account. Until one is set up, booking emails are written to the log, and Supabase's built-in sender covers sign-up and reset emails to the owner's own team addresses only. That is enough to build and test stage 2; the owner must supply an SMTP account before real guests sign up. A failed email is retried and never undoes a booking.

Emails: booking confirmed, booking cancelled with refund amount, refund sent, refund for late payment, and new booking or cancellation to the owner.

## 12. Secrets

Kept only in ignored `.env` files that the owner fills in: `DATABASE_URL`, Supabase secret key, Razorpay key id, key secret and webhook secret, SMTP details. The repo gets `.env.example` with names only. Browsers receive only public values. The database password already shared in chat must be reset first.

## 13. Errors

- Supabase unreachable: the site shows its existing "can't reach the booking service" message. No booking is accepted.
- Razorpay unreachable when booking: the hold is released and the guest is asked to try again.
- API errors keep the current `{ error }` shape with wording fit to show people.

## 14. Checks

- The 15 existing API tests keep their meaning and move to Postgres, using an in-process Postgres so no Docker is needed.
- New tests: refund amounts on each side of both cut-offs, repeated and out-of-order webhooks, forged signatures, wrong amounts, late payment with nights free and taken, refund pressed twice, refund over the limit, every admin route refused for no login, a guest, and an admin without two-step.
- One test against real Supabase, in a temporary schema removed afterwards, sends simultaneous bookings for the same nights; exactly one must win.
- By hand in Razorpay test mode: pay, abandon, resume, cancel, approve a refund.

## 15. Build order

Each stage ends with a working site.

1. Git, then the Supabase database: move stays, bookings and content out of code and SQLite.
2. Supabase logins and email.
3. Panel: login, stays, photos, calendar, bookings, guests, website content, settings.
4. Razorpay payments, refunds, and the new cancellation wording.
5. Reviews, launch checklist, full check.

Until stage 4, bookings remain unpaid as they are today, so the site must not go live before then.

## 16. Left to the builder

Database library, component structure, form and table details, exact email wording, image resizing, log format, and index choices.
