# Otla

A demo stays-booking site: Next.js front end (`web`), NestJS API on Fastify with SQLite (`api`).

Needs Node 22.18 or newer.

```
npm install
npm run dev        # site on http://localhost:3100, API on http://127.0.0.1:4100
npm test           # API tests
npm run typecheck
npm run build && npm start
```

| Endpoint | What it does |
|---|---|
| `GET /api/listings` | List stays. Filters: `land`, `place`, `guests`, `checkIn`, `checkOut`, `sort` |
| `GET /api/listings/:slug` | One stay, with taken nights and similar stays |
| `GET /api/listings/:slug/quote` | Price for `checkIn` and `checkOut` |
| `POST /api/bookings` | Reserve nights (login needed). Returns 409 if any are taken |
| `GET /api/bookings` | The logged-in guest's bookings |
| `POST /api/bookings/:reference/cancel` | Cancel your own booking, up to the day before check-in |
| `POST /api/account`, `GET /api/account` | Sign up, and see who is logged in |
| `POST /api/session`, `DELETE /api/session` | Log in and log out |
| `GET /api/places` | States and landscape counts |

Settings (all optional): `PORT`, `HOST` and `DB_FILE` for the API; `API_URL` for the site, set at build time and run time.
In production, serve the site over HTTPS and run the API with `NODE_ENV=production` so login cookies are HTTPS-only.

Accounts and bookings are saved in `api/data`. Stop the API and delete that folder to start again with sample bookings.
All homes, hosts and reviews are invented (`api/src/data.ts` and `api/src/more-listings.ts`). Photos are stock pictures loaded from Unsplash and Pexels, listed in `api/src/photos.ts`; outdoor ones show the area, not the home.

Saved stays are kept in the browser, not in the guest's account.
Maps on stay pages come from OpenStreetMap, centred on the town (`web/lib/places.ts`).
