# Admin dashboard home: plan

**Goal:** the dashboard home at http://127.0.0.1:3200 with live data from the API.
**Spec:** [design](../specs/2026-12-28-admin-dashboard-design.md). Built directly in one session.

1. **Samples** (`api/src/samples/bookings.ts`): `fillSampleBookings(db, today)`, called by `importSamples`. Tests: every demo booking has a price and guest; real bookings are untouched; repeating adds nothing.
2. **API** (`api/src/admin.*.ts`): `GET /api/admin/dashboard?days=1|7|30`, `GET /api/admin/bookings?q=`. Tests: numbers against known bookings, search with `%`, refused when forwarded, missing in production.
3. **App** (`admin/`): theme, shadcn parts, sidebar, dark mode, unbuilt pages.
4. **Screen:** capacity, cards, monthly chart, bookings and search, next arrival, API-down message.
5. **Check:** desktop, phone, dark, keyboard, load time on a production build.

**Review focus:** no bookings at all; a month with none; a very long guest or stay name; the API being down; a phone-width screen.
