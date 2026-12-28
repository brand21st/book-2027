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
| `GET /api/listings/:slug/quote` | Price for `checkIn` and `checkOut`. A logged-in guest's best discount is taken off: their loyalty level or a one-off from the owner, never both |
| `POST /api/bookings` | Reserve nights (login needed). Returns 409 if any are taken |
| `GET /api/bookings` | The logged-in guest's bookings |
| `POST /api/bookings/:reference/cancel` | Cancel your own booking, up to the day before check-in |
| `GET /api/account/phone`, `POST /api/account/phone`, `POST /api/account/phone/confirm` | Your confirmed phone number, a code to confirm one, and the code sent back |
| `POST /api/account`, `GET /api/account` | Sign up, and see who is logged in |
| `POST /api/session`, `DELETE /api/session` | Log in and log out |
| `GET /api/places` | States and landscape counts |
| `GET /api/site` | Landing rows, tabs, footer and other wording |

Settings (all optional): `DATABASE_URL`, `LOCAL_DB`, `PORT` and `HOST` for the API; the `WHATSAPP_` settings for confirming phone numbers; `API_URL` for the site, set at build time and run time.
In production, serve the site over HTTPS and run the API with `NODE_ENV=production` so login cookies are HTTPS-only.

## Database

The tables are defined in `supabase/migrations`. Only the API reads and writes them.

- **While developing**, leave `DATABASE_URL` empty. The API then runs its own Postgres in `api/data/pg` and fills it with sample stays and bookings. To start again, stop the API and delete that folder. Only one API can use the folder at a time; give a second one its own with `LOCAL_DB`.
- **For the real site**, put the Supabase connection string in `api/.env` and Supabase's certificate in `api/supabase-ca.crt` (see `api/.env.example`). `supabase db push` creates the tables, and `npm run import-samples -w api` adds the sample stays. With `NODE_ENV=production` the API won't start without it.

All homes, hosts and reviews are invented (`api/src/samples`). Photos are stock pictures loaded from Unsplash and Pexels, listed in `api/src/samples/photos.ts`; outdoor ones show the area, not the home.

Saved stays are kept in the browser, not in the guest's account.
Maps on stay pages come from OpenStreetMap, centred on the town.

## Admin panel

`admin` is the owner's panel, on http://127.0.0.1:3200. `npm run dev` starts it with the rest. Today, Bookings, Calendar and Guests are built so far. Bookings made by guests can only be looked at.

**Calendar** shows a day, a week or a month, for all homes or one.

- **Block** closes dates to guests, with a reason: repairs, own use, booked elsewhere or other.
- **Hold** keeps dates for someone for 2 hours, 24 hours, 3 days or until a time you choose, and frees them by itself. It never runs past the first night's day. A hold can be turned into a booking; you take that payment yourself.
- To pick dates, drag across free nights, or click the first and the last. "Block or hold" opens the same form.
- Click a home's name to give it rooms. Each room can then be blocked or held alone. While any room is taken, guests can't book the whole home, which is all the site sells.

The database refuses any night that's already taken, so two people can't get the same one. Guests only see that a night isn't available, never why.

**Guests** lists everyone who has an account or a booking, with their history, what their bookings are worth, and who comes back most.

- **Loyalty levels** take a percentage off the nights once a guest has completed enough stays. You can change the levels or turn them off.
- **One-off discounts** are for one guest with an account, as a percentage or an amount, and work for one booking. Cancelling that booking gives the discount back.
- A guest gets the better of the two, never both, and sees it in the price before booking. Bookings already made keep their price.

**Phone numbers:** a guest can confirm theirs in My bookings with a code sent on WhatsApp. Stays you booked for that number then count towards their level. Sending needs the `WHATSAPP_` settings in `api/.env.example`; until they're filled in, guests of the real site aren't asked. `npm run dev` runs in practice mode and prints the code in the API's window.

**Putting this on the real site:** run `supabase db push` first, then put the new code live. The earlier code still works on the new tables, but this code doesn't work on the old ones.

It has no login yet, so it works only on this computer: its API routes (`/api/admin/*`) refuse calls from other devices or passed on by the guest site, and only exist when the API is started with `--admin`, as `npm run dev` does, and never when `NODE_ENV=production`. `npm start` leaves out both the panel and its routes. "Open site" goes to `SITE_URL`, or http://localhost:3100.
