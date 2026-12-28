-- Everything the site shows and saves. Only the API reads and writes these tables:
-- the schema isn't exposed to browsers, and row-level security is on with no policies.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
CREATE SCHEMA app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;

CREATE TABLE app.profiles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  email      text NOT NULL UNIQUE CHECK (email = lower(email)),
  phone      text,
  blocked    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Passwords and sessions go away when Supabase logins arrive.
CREATE TABLE app.passwords (
  profile_id uuid PRIMARY KEY REFERENCES app.profiles ON DELETE CASCADE,
  hash       text NOT NULL
);
CREATE TABLE app.sessions (
  token      text PRIMARY KEY,
  profile_id uuid NOT NULL REFERENCES app.profiles ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE app.stays (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  name         text NOT NULL,
  place        text NOT NULL,
  state        text NOT NULL,
  land         text NOT NULL CHECK (land IN ('coast', 'hills', 'desert', 'backwater', 'forest', 'city')),
  kind         text NOT NULL,
  -- Whole rupees.
  price        integer NOT NULL CHECK (price > 0),
  cleaning     integer NOT NULL CHECK (cleaning >= 0),
  guests       integer NOT NULL CHECK (guests BETWEEN 1 AND 20),
  bedrooms     integer NOT NULL CHECK (bedrooms >= 0),
  beds         integer NOT NULL CHECK (beds >= 0),
  baths        integer NOT NULL CHECK (baths >= 0),
  arrival_from text NOT NULL,
  arrival_time text NOT NULL,
  summary      text NOT NULL,
  about        text[] NOT NULL,
  amenities    text[] NOT NULL,
  rules        text[] NOT NULL,
  host_name    text NOT NULL,
  host_since   integer NOT NULL,
  host_note    text NOT NULL,
  -- Roughly where it is, for the public map. Never the exact home.
  lat          double precision,
  lng          double precision,
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'hidden')),
  is_demo      boolean NOT NULL DEFAULT false,
  position     integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app.stay_photos (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stay_id  uuid NOT NULL REFERENCES app.stays ON DELETE CASCADE,
  src      text NOT NULL,
  alt      text NOT NULL CHECK (alt <> ''),
  caption  text NOT NULL,
  position integer NOT NULL,
  UNIQUE (stay_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE app.bookings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference    text NOT NULL UNIQUE,
  stay_id      uuid NOT NULL REFERENCES app.stays ON DELETE RESTRICT,
  profile_id   uuid REFERENCES app.profiles,
  check_in     date NOT NULL,
  check_out    date NOT NULL,
  guests       integer NOT NULL CHECK (guests >= 0),
  status       text NOT NULL CHECK (status IN ('held', 'confirmed', 'cancelled', 'expired', 'blocked')),
  held_until   timestamptz,
  -- The price as it was when booked, in whole rupees.
  nightly      integer NOT NULL DEFAULT 0,
  subtotal     integer NOT NULL DEFAULT 0,
  cleaning     integer NOT NULL DEFAULT 0,
  service      integer NOT NULL DEFAULT 0,
  total        integer NOT NULL DEFAULT 0,
  refund_rule  jsonb,
  cancelled_at timestamptz,
  is_demo      boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (check_out > check_in),
  -- The database itself refuses to sell or block a night twice. The day someone leaves is free.
  CONSTRAINT no_double_booking EXCLUDE USING gist
    (stay_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
    WHERE (status IN ('held', 'confirmed', 'blocked'))
);
CREATE INDEX bookings_by_profile ON app.bookings (profile_id);

CREATE TABLE app.reviews (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stay_id    uuid NOT NULL REFERENCES app.stays ON DELETE CASCADE,
  booking_id uuid UNIQUE REFERENCES app.bookings,
  name       text NOT NULL,
  month      text NOT NULL,
  stars      integer NOT NULL CHECK (stars BETWEEN 1 AND 5),
  text       text NOT NULL,
  visible    boolean NOT NULL DEFAULT true,
  is_demo    boolean NOT NULL DEFAULT false,
  position   integer NOT NULL DEFAULT 0
);
CREATE INDEX reviews_by_stay ON app.reviews (stay_id);

CREATE TABLE app.landing_rows (
  id       text PRIMARY KEY,
  title    text NOT NULL,
  note     text,
  position integer NOT NULL,
  visible  boolean NOT NULL DEFAULT true,
  kind     text NOT NULL CHECK (kind IN ('filter', 'picked')),
  settings jsonb NOT NULL DEFAULT '{}'
);

CREATE TABLE app.site_settings (
  key   text PRIMARY KEY,
  value jsonb NOT NULL
);

ALTER TABLE app.profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.passwords     ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.sessions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.stays         ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.stay_photos   ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.bookings      ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.reviews       ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.landing_rows  ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.site_settings ENABLE ROW LEVEL SECURITY;
