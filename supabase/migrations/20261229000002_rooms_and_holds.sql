-- Rooms inside homes, and dates the owner blocks or holds.
-- Every booking, block and hold lists the rooms it takes. One constraint on that list refuses every clash,
-- whether it's room against room or room against whole home.

CREATE TABLE app.rooms (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stay_id  uuid NOT NULL REFERENCES app.stays ON DELETE CASCADE,
  name     text NOT NULL CHECK (name ~ '\S'),
  sleeps   integer NOT NULL CHECK (sleeps >= 1),
  position integer NOT NULL DEFAULT 0,
  archived boolean NOT NULL DEFAULT false,
  UNIQUE (id, stay_id)
);
CREATE UNIQUE INDEX room_names ON app.rooms (stay_id, lower(name)) WHERE NOT archived;

ALTER TABLE app.bookings
  ADD COLUMN whole_home    boolean NOT NULL DEFAULT true,
  ADD COLUMN made_by_owner boolean NOT NULL DEFAULT false,
  -- For the owner only: who a hold is for, and why dates are blocked.
  ADD COLUMN contact_name  text,
  ADD COLUMN contact_phone text,
  ADD COLUMN note          text,
  ADD COLUMN block_reason  text CHECK (block_reason IN ('repairs', 'own_use', 'booked_elsewhere', 'other')),
  ADD COLUMN updated_at    timestamptz NOT NULL DEFAULT now(),
  ADD UNIQUE (id, stay_id),
  DROP CONSTRAINT no_double_booking,
  DROP CONSTRAINT bookings_status_check,
  -- Released: a block or hold the owner ended.
  ADD CONSTRAINT bookings_status_check CHECK (status IN ('held', 'confirmed', 'cancelled', 'expired', 'blocked', 'released'));
UPDATE app.bookings SET block_reason = 'other' WHERE status = 'blocked';

-- Insert only booking_id and room_id. The rest is copied from the booking, and follows it.
CREATE TABLE app.booking_rooms (
  booking_id   uuid NOT NULL,
  room_id      uuid NOT NULL,
  stay_id      uuid NOT NULL,
  check_in     date NOT NULL,
  check_out    date NOT NULL,
  takes_nights boolean NOT NULL,
  PRIMARY KEY (booking_id, room_id),
  -- Both keys include the stay, so a booking can't take a room in another home.
  FOREIGN KEY (booking_id, stay_id) REFERENCES app.bookings (id, stay_id) ON DELETE CASCADE,
  FOREIGN KEY (room_id, stay_id) REFERENCES app.rooms (id, stay_id),
  -- The database itself refuses to sell, hold or block a room twice for one night. The day someone leaves is free.
  CONSTRAINT no_double_booking EXCLUDE USING gist
    (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&) WHERE (takes_nights)
);

ALTER TABLE app.rooms         ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.booking_rooms ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION app.takes_nights(status text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT status IN ('held', 'confirmed', 'blocked')
$$;

-- A home always has at least one room. With only one, it's rented whole.
CREATE FUNCTION app.first_room() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  INSERT INTO app.rooms (stay_id, name, sleeps) VALUES (NEW.id, 'Whole home', greatest(NEW.guests, 1));
  RETURN NULL;
END $$;

CREATE FUNCTION app.copy_booking() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  SELECT b.stay_id, b.check_in, b.check_out, app.takes_nights(b.status)
  INTO NEW.stay_id, NEW.check_in, NEW.check_out, NEW.takes_nights
  FROM app.bookings b WHERE b.id = NEW.booking_id;
  RETURN NEW;
END $$;

CREATE FUNCTION app.touch() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = clock_timestamp();
  RETURN NEW;
END $$;

-- Keeps a booking's rooms in step with it. Lock the stay before changing its bookings, so changes queue up.
CREATE FUNCTION app.follow_booking() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  -- A constraint can't look at the clock, so holds that have ended are marked just before they'd be in the way.
  IF app.takes_nights(NEW.status) THEN
    UPDATE app.bookings SET status = 'expired'
    WHERE stay_id = NEW.stay_id AND id <> NEW.id AND status = 'held' AND held_until <= clock_timestamp();
  END IF;
  IF TG_OP = 'UPDATE' THEN
    UPDATE app.booking_rooms SET check_in = NEW.check_in, check_out = NEW.check_out, takes_nights = app.takes_nights(NEW.status)
    WHERE booking_id = NEW.id;
  END IF;
  IF NEW.whole_home AND (TG_OP = 'INSERT' OR app.takes_nights(NEW.status)) THEN
    INSERT INTO app.booking_rooms (booking_id, room_id)
    SELECT NEW.id, r.id FROM app.rooms r WHERE r.stay_id = NEW.stay_id AND NOT r.archived
    ON CONFLICT (booking_id, room_id) DO NOTHING;
  END IF;
  RETURN NULL;
END $$;

-- Checked when the transaction ends. A booking without a room would close nothing.
CREATE FUNCTION app.booking_has_room() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  wanted uuid;
BEGIN
  IF TG_TABLE_NAME = 'bookings' THEN wanted := NEW.id; ELSE wanted := OLD.booking_id; END IF;
  IF EXISTS (
    SELECT 1 FROM app.bookings b WHERE b.id = wanted AND app.takes_nights(b.status)
      AND NOT EXISTS (SELECT 1 FROM app.booking_rooms r WHERE r.booking_id = b.id)
  ) THEN
    RAISE EXCEPTION 'A booking needs at least one room' USING ERRCODE = '23514', CONSTRAINT = 'booking_has_room';
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER first_room AFTER INSERT ON app.stays FOR EACH ROW EXECUTE FUNCTION app.first_room();
CREATE TRIGGER copy_booking BEFORE INSERT ON app.booking_rooms FOR EACH ROW EXECUTE FUNCTION app.copy_booking();

-- What's already there: every home is rented whole, and every booking takes all of it.
INSERT INTO app.rooms (stay_id, name, sleeps) SELECT id, 'Whole home', greatest(guests, 1) FROM app.stays;
INSERT INTO app.booking_rooms (booking_id, room_id) SELECT b.id, r.id FROM app.bookings b JOIN app.rooms r ON r.stay_id = b.stay_id;

CREATE TRIGGER touch BEFORE UPDATE ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.touch();
CREATE TRIGGER follow_booking AFTER INSERT OR UPDATE OF check_in, check_out, status, whole_home ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.follow_booking();
CREATE CONSTRAINT TRIGGER booking_has_room AFTER INSERT OR UPDATE ON app.bookings
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.booking_has_room();
CREATE CONSTRAINT TRIGGER booking_keeps_room AFTER DELETE ON app.booking_rooms
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION app.booking_has_room();
