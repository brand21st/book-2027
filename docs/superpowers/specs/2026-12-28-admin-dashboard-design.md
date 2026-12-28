# Otla admin dashboard home: design

Status: the owner chose "dashboard first, on this computer only, logins later" on 2026-12-28. Part of the [admin panel design](2026-12-28-admin-panel-design.md), section 8. It brings the first screen of stage 3 forward.

**[Owner]** Looks like the Yow Island reference. shadcn/ui. Smooth and fast. NestJS on Fastify.

## Approaches

| Approach | Trade-off | Result |
|---|---|---|
| Dashboard first, local only | Visible soonest; must stay off the internet until logins exist | **Picked by the owner** |
| Logins first | Safe anywhere, but nothing to see until Supabase keys arrive | Later |
| Throwaway mockup | Quick, but built twice | Dropped |

## The screen

`admin/`, a new workspace: Next.js, Tailwind, shadcn/ui, port 3200.

| Reference | Otla |
|---|---|
| Activity Capacity, with a range picker | Nights booked for each of the six landscapes: today, next 7 or next 30 days. Chips show who is staying now |
| Four small cards | Arriving today, guests staying, booked this month, guest rating |
| Revenue | Booking value by arrival month: three months back, this month, three ahead |
| List Activity | Latest bookings. The search box searches all bookings by guest, stay, town or reference |
| Weather photo | Next arrival, on the stay's photo |
| Add Activity | Open the guest site. Adding stays comes with the Stays page |
| Sidebar | Today, Bookings, Calendar, Stays, Guests, Reviews, Website, Settings, dark mode. Unbuilt pages say so |

- "Booking value" is never called revenue: no payment is taken until stage 4.
- Light and dark, phone and desktop, reduced motion respected.
- Charts are plain HTML and CSS, so almost no JavaScript is sent.

## Keeping it private until logins exist

- The API has no `/api/admin` routes when `NODE_ENV=production`.
- Otherwise they answer only direct calls from this computer. Calls passed on by another server are refused, because the guest site forwards `/api/*` and other devices on the network can open it.
- The panel's own server listens on 127.0.0.1 only.

## Sample data

Sample bookings had no price and no guest. They get prices from their stay and invented guests with `@sample.invalid` addresses, plus about four months of history. Only rows marked `is_demo` change.
