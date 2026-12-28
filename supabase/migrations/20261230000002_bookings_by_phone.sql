-- Finds the bookings the owner made for a guest's phone number without reading all of them.
CREATE INDEX bookings_by_phone ON app.bookings (app.phone_key(contact_phone)) WHERE profile_id IS NULL;
