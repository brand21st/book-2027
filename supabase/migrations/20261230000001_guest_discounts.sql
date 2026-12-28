-- Money off for guests: one-off discounts the owner gives, and loyalty levels kept in site_settings under 'loyalty'.

CREATE TABLE app.discounts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES app.profiles ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('percent', 'amount')),
  -- A percentage of the nights, or whole rupees.
  value      integer NOT NULL CHECK (value > 0 AND (kind = 'amount' OR value <= 100)),
  -- The guest sees this beside the price.
  label      text NOT NULL CHECK (label ~ '\S'),
  -- The last day it can be used to book. Null for no end.
  expires_on date,
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX discounts_by_profile ON app.discounts (profile_id);
ALTER TABLE app.discounts ENABLE ROW LEVEL SECURITY;

-- What came off the price when it was booked. The total already has it taken off.
ALTER TABLE app.bookings
  ADD COLUMN discount       integer NOT NULL DEFAULT 0 CHECK (discount >= 0),
  ADD COLUMN discount_label text,
  -- Empty when the money off came from a loyalty level.
  ADD COLUMN discount_id    uuid REFERENCES app.discounts;
-- One booking per discount. Cancelling the booking gives it back.
CREATE UNIQUE INDEX discount_used_once ON app.bookings (discount_id) WHERE status IN ('held', 'confirmed');

-- The last ten digits, so +91 98470 12345 and 098470 12345 are one number. Null when it's too short to be sure.
CREATE FUNCTION app.phone_key(phone text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE WHEN length(regexp_replace(phone, '\D', '', 'g')) >= 10 THEN right(regexp_replace(phone, '\D', '', 'g'), 10) END
$$;
CREATE INDEX profiles_by_phone ON app.profiles (app.phone_key(phone));

-- Whose booking it is. One the owner made belongs to the account with the same phone number, or else to that number.
-- Without a number there's no telling two people of the same name apart, so it stands alone.
CREATE VIEW app.booking_guests WITH (security_invoker = true) AS
SELECT b.id AS booking_id, w.profile_id,
  CASE WHEN w.profile_id IS NOT NULL THEN 'a-' || w.profile_id::text
    WHEN app.phone_key(b.contact_phone) IS NOT NULL THEN 'p-' || md5(app.phone_key(b.contact_phone))
    ELSE 'b-' || b.reference END AS key
FROM app.bookings b
CROSS JOIN LATERAL (
  SELECT coalesce(b.profile_id, (
    SELECT p.id FROM app.profiles p WHERE app.phone_key(p.phone) = app.phone_key(b.contact_phone) ORDER BY p.created_at, p.id LIMIT 1)) AS profile_id
) w
WHERE b.status <> 'blocked' AND b.block_reason IS NULL AND (b.profile_id IS NOT NULL OR b.contact_name IS NOT NULL);
