-- A guest's phone number, confirmed with a code. profiles.phone only ever holds a confirmed number, and one number belongs to one account.
DROP INDEX app.profiles_by_phone;
CREATE UNIQUE INDEX profiles_by_phone ON app.profiles (app.phone_key(phone));

-- Every code sent in the last two days, which is also how sending is limited.
CREATE TABLE app.phone_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES app.profiles ON DELETE CASCADE,
  phone      text NOT NULL,
  hash       text NOT NULL,
  tries      integer NOT NULL DEFAULT 0,
  -- Set back to now when it's used, replaced or couldn't be sent.
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX phone_codes_by_time ON app.phone_codes (created_at);
ALTER TABLE app.phone_codes ENABLE ROW LEVEL SECURITY;
