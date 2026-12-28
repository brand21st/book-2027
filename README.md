# Otla

A demo stays-booking site: Next.js front end (`web`), an owner's panel (`admin`), NestJS API on Fastify with Postgres (`api`).

Needs Node 22.18 or newer.

```
npm install
npm run dev        # site on http://localhost:3100, admin on http://127.0.0.1:3200, API on http://127.0.0.1:4100
npm test           # API and landing-row tests
npm run test:live -w api   # simultaneous bookings against the database in api/.env
npm run typecheck
npm run build && npm start
```

| Endpoint | What it does |
|---|---|
| `GET /api/listings` | List stays. Filters: `land`, `place`, `guests`, `checkIn`, `checkOut`, `sort`. Each stay has an `offer`: the searched dates or its next free weekend, with the full price |
| `GET /api/listings/:slug` | One stay, with taken nights and similar stays. Takes `checkIn`, `checkOut` and `guests` for the similar stays |
| `GET /api/listings/:slug/quote` | Price for `checkIn` and `checkOut` |
| `POST /api/bookings` | Reserve nights (login needed). Returns 409 if any are taken |
| `GET /api/bookings` | The logged-in guest's bookings |
| `POST /api/bookings/:reference/cancel` | Cancel your own booking, up to the day before check-in |
| `POST /api/account`, `GET /api/account` | Sign up, and see who is logged in |
| `POST /api/session`, `DELETE /api/session` | Log in and log out |
| `GET /api/places` | States and landscape counts |
| `GET /api/site` | Landing rows, tabs, footer and other wording |

Settings (all optional): `DATABASE_URL`, `LOCAL_DB`, `PORT` and `HOST` for the API; `API_URL` for the site, set at build time and run time.
In production, serve the site over HTTPS and run the API with `NODE_ENV=production` so login cookies are HTTPS-only.

## Database

The tables are defined in `supabase/migrations`. Only the API reads and writes them.

- **While developing**, leave `DATABASE_URL` empty. The API then runs its own Postgres in `api/data/pg` and fills it with sample stays and bookings. To start again, stop the API and delete that folder. Only one API can use the folder at a time; give a second one its own with `LOCAL_DB`.
- **For the real site**, put the Supabase connection string in `api/.env` and Supabase's certificate in `api/supabase-ca.crt` (see `api/.env.example`). `supabase db push` creates the tables, and `npm run import-samples -w api` adds the sample stays. With `NODE_ENV=production` the API won't start without it.

All homes, hosts and reviews are invented (`api/src/samples`). Photos are stock pictures loaded from Unsplash and Pexels, listed in `api/src/samples/photos.ts`; outdoor ones show the area, not the home.

Saved stays are kept in the browser, not in the guest's account.
Maps on stay pages come from OpenStreetMap, centred on the town.

## Admin panel

`admin` is the owner's panel, on http://127.0.0.1:3200. `npm run dev` starts it with the rest. Today, Bookings and Calendar are built so far; they only show, nothing can be changed yet.

It has no login yet, so it works only on this computer: its API routes (`/api/admin/*`) refuse calls from other devices or passed on by the guest site, and don't exist when `NODE_ENV=production`. `npm start` leaves it out. "Open site" goes to `SITE_URL`, or http://localhost:3100.
